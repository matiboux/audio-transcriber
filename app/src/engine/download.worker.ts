// Downloads one model. The page terminates the worker to cancel.
import { ModelRegistry } from '@huggingface/transformers'

import { formatSize } from '~/audio/format'
import { logInfo, since } from '~/debug/log'
import { cacheModelFiles, deleteOldRevisions, weightFiles } from '~/models/cache'
import type { DownloadRequest, DownloadResponse } from './protocol'
import { fetchEngine } from './tinyasr/source'

/** Least time between two reports of progress */
const PROGRESS_MS = 250

function send(response: DownloadResponse)
{
	self.postMessage(response)
}

self.onmessage = async ({ data }: MessageEvent<DownloadRequest>) =>
{
	const { repo, revision, backend, dtype, dataFiles } = data
	try
	{
		const listed = data.files ? [] : await ModelRegistry.get_pipeline_files('automatic-speech-recognition', repo, {
			device: backend,
			dtype: { ...dtype },
		})
		// The library lists full precision encoders whatever is asked, so the weights are named here
		const files = [ ...listed.filter(file => !file.startsWith('onnx/')), ...weightFiles({ dtype, dataFiles, files: data.files }) ]

		logInfo(`Downloading ${repo} for ${backend}: ${files.length} files`)
		const started = performance.now()
		let loaded = 0
		let reportedAt = 0
		const fetched = await cacheModelFiles(repo, files, bytes =>
		{
			loaded += bytes
			// Chunks arrive far more often than the page needs to hear of them
			if (performance.now() - reportedAt >= PROGRESS_MS)
			{
				reportedAt = performance.now()
				send({ type: 'progress', loaded })
			}
		}, revision)
		if (data.runtime === 'tinyasr')
		{
			await fetchEngine()
			// Only once the new files are all stored, so a failed update keeps the old ones
			await deleteOldRevisions(repo, revision!)
		}
		logInfo(`Downloaded ${repo} in ${since(started)}: ${fetched} files fetched (${formatSize(loaded)}),`
			+ ` ${files.length - fetched} already stored or not offered`)
		send({ type: 'done' })
	}
	catch (error)
	{
		console.error(error)
		send({ type: 'error', message: error instanceof Error ? error.message : String(error) })
	}
}
