import { atom } from 'nanostores'

import { debugging } from '~/debug/log'
import { CancelledError } from '~/engine/engine'
import type { Backend } from '~/models/catalog'
import { device, diarizationCached } from '~/models/device'
import type { Turn } from './turns'

export interface DiarizationRequest
{
	audio: Float32Array
	/** How many speakers to find, 0 leaves it to be guessed */
	speakers: number
	debug: boolean
	/** Whether to try the graphics card */
	webgpu: boolean
}

export interface DiarizationProgress
{
	step: 'loading' | 'analysing'
	/** From 0 to 1 */
	progress: number
}

export type DiarizationResponse =
	| { type: 'progress' } & DiarizationProgress
	/** Both models are in memory, voices being compared on `device` */
	| { type: 'loaded', device: Backend }
	| { type: 'done', turns: Turn[] }
	| { type: 'error', message: string }

export type DiarizationWorker = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>

const createWorker = (): DiarizationWorker =>
	new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })

/** Finds the speakers of a recording in a worker, which only lives for that long */
export function createDiarizer(spawn: () => DiarizationWorker = createWorker)
{
	let abort: (() => void) | null = null
	// Where voices are compared, while the models are in memory
	const loadedOn = atom<Backend | null>(null)

	function cancel()
	{
		abort?.()
	}

	function run(
		audio: Float32Array,
		speakers: number,
		onProgress: (progress: DiarizationProgress) => void,
	): Promise<Turn[]>
	{
		cancel()
		const worker = spawn()

		let stop: () => void
		return new Promise<Turn[]>((resolve, reject) =>
			{
				stop = () => reject(new CancelledError())
				abort = stop
				worker.onmessage = ({ data }: MessageEvent<DiarizationResponse>) =>
				{
					if (data.type === 'progress')
					{
						// A fallback loads them again
						if (data.step === 'loading')
						{
							loadedOn.set(null)
						}
						onProgress(data)
					}
					else if (data.type === 'loaded')
					{
						loadedOn.set(data.device)
						diarizationCached.set(true)
					}
					else if (data.type === 'done')
					{
						resolve(data.turns)
					}
					else
					{
						reject(new Error(data.message))
					}
				}
				worker.onerror = event => reject(new Error(event.message || 'The speaker worker crashed'))
				const detected = device.get()
				// Phones are left on the processor, as for the speech models
				const webgpu = !!detected?.webgpu && !detected.mobile
				worker.postMessage({ audio, speakers, debug: debugging(), webgpu } satisfies DiarizationRequest, [ audio.buffer as ArrayBuffer ])
			})
			.finally(() =>
				{
					worker.terminate()
					loadedOn.set(null)
					if (abort === stop)
					{
						abort = null
					}
				})
	}

	return { run, cancel, loadedOn }
}

export const diarizer = createDiarizer()
