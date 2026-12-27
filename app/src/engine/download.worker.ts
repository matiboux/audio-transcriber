// Downloads one model. The page terminates the worker to cancel.
import { ModelRegistry } from '@huggingface/transformers'

import { cacheModelFiles } from '~/models/cache'
import type { DownloadRequest, DownloadResponse } from './protocol'

function send(response: DownloadResponse)
{
	self.postMessage(response)
}

self.onmessage = async ({ data }: MessageEvent<DownloadRequest>) =>
{
	const { repo, backend, dtype, dataFiles } = data
	try
	{
		const listed = await ModelRegistry.get_pipeline_files('automatic-speech-recognition', repo, {
			device: backend,
			dtype: { ...dtype },
		})
		const files = new Set([ ...listed, ...dataFiles.map(file => `onnx/${file}`) ])

		let loaded = 0
		await cacheModelFiles(repo, [ ...files ], bytes =>
		{
			loaded += bytes
			send({ type: 'progress', loaded })
		})
		send({ type: 'done' })
	}
	catch (error)
	{
		console.error(error)
		send({ type: 'error', message: error instanceof Error ? error.message : String(error) })
	}
}
