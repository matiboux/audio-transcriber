import { atom } from 'nanostores'

import type { Cue } from '~/audio/timestamps'
import { debugging } from '~/debug/log'
import { weightFiles } from '~/models/cache'
import type { Backend, SpeechModel } from '~/models/catalog'
import type { EngineRequest, EngineResponse, TranscriptionOptions } from './protocol'

export interface EngineState
{
	status: 'idle' | 'loading' | 'ready' | 'transcribing'
	modelId: string | null
	backend: Backend | null
	/** Share of the model read, from 0 to 1. At 1 it is being prepared. */
	progress: number
}

export interface TranscriptionProgress
{
	text: string
	done: number
	total: number
	/** From 0 to 1 */
	progress: number
	/** Speed of the decoder so far, for the models that have one */
	tokensPerSecond?: number
	/** Timed lines so far, when the text has times or speakers */
	cues?: Cue[]
}

export type EngineWorker = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>

export class CancelledError extends Error
{
	constructor()
	{
		super('Cancelled')
		this.name = 'CancelledError'
	}
}

const idle: EngineState = { status: 'idle', modelId: null, backend: null, progress: 0 }

const createWorker = (): EngineWorker =>
	new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })

/**
 * Keeps at most one model in memory: each model lives in its own worker,
 * terminated before another one is started. Nothing is loaded until asked for.
 */
export function createEngine(spawn: () => EngineWorker = createWorker)
{
	const state = atom<EngineState>(idle)

	let worker: EngineWorker | null = null
	let loading: { modelId: string, promise: Promise<void> } | null = null
	let abort: ((error: Error) => void) | null = null
	// Incremented on unload, to stop a load from trying its next backend
	let generation = 0
	// Resolves once the worker is done with the last transcription, even a cancelled one
	let settled: Promise<unknown> = Promise.resolve()

	/** Sends a request and waits for the response that completes it */
	function request(
		message: EngineRequest,
		until: 'ready' | 'done',
		onUpdate: (response: EngineResponse) => void,
		transfer: Transferable[] = [],
	)
	{
		return new Promise<EngineResponse>((resolve, reject) =>
			{
				abort = reject
				worker!.onmessage = ({ data }: MessageEvent<EngineResponse>) =>
				{
					if (data.type === 'cancelled')
					{
						reject(new CancelledError())
					}
					else if (data.type === 'error')
					{
						reject(new Error(data.message))
					}
					else if (data.type === until)
					{
						resolve(data)
					}
					else
					{
						onUpdate(data)
					}
				}
				worker!.onerror = event => reject(new Error(event.message || 'The model worker crashed'))
				worker!.postMessage(message, transfer)
			})
	}

	function unload()
	{
		generation++
		worker?.terminate()
		worker = null
		loading = null
		abort?.(new CancelledError())
		abort = null
		state.set(idle)
	}

	async function loadWith(model: SpeechModel, backends: Backend[])
	{
		const current = generation
		let failure: unknown = new Error('No compatible backend')

		for (const backend of backends)
		{
			const weights = model.backends[backend]!
			worker = spawn()
			state.set({ status: 'loading', modelId: model.id, backend, progress: 0 })
			try
			{
				await request(
					{ type: 'load', repo: model.repo, revision: model.revision, runtime: model.runtime, backend, dtype: weights.dtype, files: weightFiles(weights), debug: debugging() },
					'ready',
					response =>
					{
						if (response.type === 'progress')
						{
							// The library total counts files it lists but never reads
							// Only complete once the worker says so, never going back after that
							const progress = Math.min(0.99, response.loaded / (weights.downloadMB * 1e6))
							state.set({ ...state.get(), progress: Math.max(state.get().progress, progress) })
						}
						else if (response.type === 'preparing')
						{
							state.set({ ...state.get(), progress: 1 })
						}
					},
				)
				state.set({ status: 'ready', modelId: model.id, backend, progress: 1 })
				return
			}
			catch (error)
			{
				if (current !== generation)
				{
					throw error
				}
				failure = error
				console.warn(`[transcriber] ${model.id} failed to load on ${backend}:`, error)
				worker.terminate()
				worker = null
			}
		}

		unload()
		throw failure
	}

	function load(model: SpeechModel, backends: Backend[]): Promise<void>
	{
		if (state.get().modelId === model.id)
		{
			return loading?.promise ?? Promise.resolve()
		}

		unload()
		const promise = loadWith(model, backends).finally(() =>
			{
				if (loading?.promise === promise)
				{
					loading = null
				}
			})
		loading = { modelId: model.id, promise }
		return promise
	}

	async function transcribe(
		audio: Float32Array,
		language: string | null,
		onProgress: (progress: TranscriptionProgress) => void,
		options: TranscriptionOptions = {},
	): Promise<string>
	{
		if (state.get().status !== 'ready')
		{
			throw new Error('The model is not ready')
		}

		const current = generation
		const ready = () =>
		{
			// Unloading already reset the state
			if (current === generation)
			{
				state.set({ ...state.get(), status: 'ready' })
			}
		}

		state.set({ ...state.get(), status: 'transcribing' })
		const response = request(
			{ type: 'transcribe', audio, language, options },
			'done',
			update => update.type === 'partial' && onProgress(update),
			[ audio.buffer as ArrayBuffer ],
		)
		settled = response.then(ready, error =>
			{
				if (error instanceof CancelledError)
				{
					ready()
				}
				// The model may be left in a broken state, start over next time
				else
				{
					unload()
				}
			})

		try
		{
			return (await response as { text: string }).text
		}
		finally
		{
			await settled
		}
	}

	/** Asks the worker to give up, the model stays loaded */
	function cancelTranscription()
	{
		if (state.get().status === 'transcribing')
		{
			worker?.postMessage({ type: 'cancel' } satisfies EngineRequest)
		}
	}

	return { state, load, unload, transcribe, cancelTranscription, settled: () => settled }
}

export const engine = createEngine()
