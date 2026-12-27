// Downloads one model. The page terminates the worker to cancel.
import { ModelRegistry } from '@huggingface/transformers'

import { cacheModelFiles, weightFiles } from '~/models/cache'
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
		// The library lists full precision encoders whatever is asked, so the weights are named here
		const files = [ ...listed.filter(file => !file.startsWith('onnx/')), ...weightFiles({ dtype, dataFiles }) ]

		let loaded = 0
		await cacheModelFiles(repo, files, bytes =>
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
