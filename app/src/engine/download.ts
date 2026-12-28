import { atom } from 'nanostores'

import type { Backend, SpeechModel } from '~/models/catalog'
import { refreshDevice } from '~/models/device'
import { markModelUsed } from '~/models/expiry'
import { getWeights } from '~/models/ranking'
import type { DownloadRequest, DownloadResponse } from './protocol'

export interface DownloadState
{
	/** The model being downloaded, or the last one that failed */
	modelId: string
	/** From 0 to 1 */
	progress: number
	error: string | null
}

export type DownloadWorker = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>

const createWorker = (): DownloadWorker =>
	new Worker(new URL('./download.worker.ts', import.meta.url), { type: 'module' })

/** Fetches models ahead of their use, one at a time */
export function createDownloader(spawn: () => DownloadWorker = createWorker, onDone: () => unknown = refreshDevice)
{
	const state = atom<DownloadState | null>(null)
	let worker: DownloadWorker | null = null

	function stop()
	{
		worker?.terminate()
		worker = null
	}

	function cancel()
	{
		stop()
		state.set(null)
	}

	function start(model: SpeechModel, backend: Backend)
	{
		if (worker)
		{
			return
		}

		const { dtype, dataFiles = [], files, downloadMB } = getWeights(model, backend)
		const fail = (error: string) =>
		{
			console.error(`Download of ${model.id} failed: ${error}`)
			stop()
			state.set({ modelId: model.id, progress: 0, error })
		}

		// Starts the delay before an unused download is deleted
		markModelUsed(model.id)
		state.set({ modelId: model.id, progress: 0, error: null })

		worker = spawn()
		worker.onmessage = ({ data }: MessageEvent<DownloadResponse>) =>
		{
			if (data.type === 'progress')
			{
				// The listed size is approximate, completion is told apart
				const progress = Math.min(0.99, data.loaded / (downloadMB * 1e6))
				state.set({ modelId: model.id, progress, error: null })
			}
			else if (data.type === 'done')
			{
				stop()
				state.set(null)
				onDone()
			}
			else
			{
				fail(data.message)
			}
		}
		worker.onerror = event => fail(event.message || 'The download stopped unexpectedly')
		worker.postMessage({ repo: model.repo, revision: model.revision, runtime: model.runtime, backend, dtype, dataFiles, files } satisfies DownloadRequest)
	}

	return { state, start, cancel }
}

export const downloader = createDownloader()
