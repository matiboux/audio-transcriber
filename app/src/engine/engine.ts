import { atom } from 'nanostores'

import type { Cue } from '~/audio/timestamps'
import { SAMPLE_RATE } from '~/audio/decode'
import { debugging } from '~/debug/log'
import { benchmarking } from '~/debug/usage'
import type { GpuUsage } from '~/debug/usage'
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

/** What the last model to load cost, kept after it is unloaded */
export interface EngineUsage
{
	modelId: string
	backend: Backend
	loadSeconds: number | null
	/** Of the last transcription that completed */
	transcription: { audioSeconds: number, seconds: number, tokensPerSecond: number | null } | null
	/** Only measured on WebGPU, when benchmarking */
	gpu: GpuUsage | null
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
	const usage = atom<EngineUsage | null>(null)

	function measured(changes: Partial<EngineUsage>)
	{
		const current = usage.get()
		if (current)
		{
			usage.set({ ...current, ...changes })
		}
	}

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
					if ('usage' in data && data.usage)
					{
						measured({ gpu: data.usage })
					}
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
			usage.set({ modelId: model.id, backend, loadSeconds: null, transcription: null, gpu: null })
			const started = performance.now()
			try
			{
				await request(
					{ type: 'load', repo: model.repo, revision: model.revision, runtime: model.runtime, backend, dtype: weights.dtype, files: weightFiles(weights), debug: debugging(), benchmark: benchmarking() },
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
				measured({ loadSeconds: (performance.now() - started) / 1000 })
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
		// The samples are handed over to the worker, count them first
		const audioSeconds = audio.length / SAMPLE_RATE
		const started = performance.now()
		let tokensPerSecond: number | null = null
		// Not to show the last run as if it was this one
		measured({ transcription: null })
		const response = request(
			{ type: 'transcribe', audio, language, options },
			'done',
			update =>
			{
				if (update.type === 'partial')
				{
					tokensPerSecond = update.tokensPerSecond ?? tokensPerSecond
					onProgress(update)
				}
			},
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
			const { text } = await response as { text: string }
			measured({ transcription: { audioSeconds, seconds: (performance.now() - started) / 1000, tokensPerSecond } })
			return text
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

	return { state, usage, load, unload, transcribe, cancelTranscription, settled: () => settled }
}

export const engine = createEngine()
