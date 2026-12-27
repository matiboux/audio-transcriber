// Runs one model. The page terminates the worker to free its memory.
import { env, pipeline } from '@huggingface/transformers'
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'

// Serve the runtime with the app instead of fetching it from a CDN
import asyncifyWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import asyncifyMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import plainWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import plainMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'

import { SAMPLE_RATE } from '~/audio/decode'
import { splitAudio } from '~/audio/split'
import type { EngineRequest, EngineResponse } from './protocol'

env.allowLocalModels = false
// Keep the build the library picked for this browser: older Safari needs the plain one
const defaultPaths = env.backends.onnx.wasm!.wasmPaths as { mjs?: string } | undefined
env.backends.onnx.wasm!.wasmPaths = defaultPaths?.mjs && !String(defaultPaths.mjs).includes('asyncify')
	? { wasm: plainWasmUrl, mjs: plainMjsUrl }
	: { wasm: asyncifyWasmUrl, mjs: asyncifyMjsUrl }

let transcriber: AutomaticSpeechRecognitionPipeline | null = null

function send(response: EngineResponse)
{
	self.postMessage(response)
}

async function handle(request: EngineRequest)
{
	if (request.type === 'load')
	{
		transcriber = await pipeline('automatic-speech-recognition', request.repo, {
			device: request.backend,
			dtype: request.dtype,
			progress_callback: info =>
			{
				if (info.status === 'progress_total')
				{
					send({ type: 'progress', loaded: info.loaded, total: info.total })
				}
			},
		})
		send({ type: 'ready' })
		return
	}

	if (!transcriber)
	{
		throw new Error('No model loaded')
	}

	const segments = splitAudio(request.audio, SAMPLE_RATE)
	let text = ''
	for (const [ index, segment ] of segments.entries())
	{
		const output = await transcriber(
			segment,
			request.language ? { language: request.language, task: 'transcribe' } : {},
		)
		const result = Array.isArray(output) ? output[0]! : output
		text = `${text} ${result.text.trim()}`.trim()
		send({ type: 'partial', text, done: index + 1, total: segments.length })
	}
	send({ type: 'done', text })
}

self.onmessage = async (event: MessageEvent<EngineRequest>) =>
{
	try
	{
		await handle(event.data)
	}
	catch (error)
	{
		console.error(error)
		send({ type: 'error', message: error instanceof Error ? error.message : String(error) })
	}
}
