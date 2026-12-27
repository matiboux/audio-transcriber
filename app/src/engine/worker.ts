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
import { formatTimestamps } from '~/audio/timestamps'
import type { Word } from '~/audio/timestamps'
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

	const { language, options: { mode, timestamps } } = request
	const segments = splitAudio(request.audio, SAMPLE_RATE)
	const words: Word[] = []
	let offset = 0
	let text = ''
	for (const [ index, segment ] of segments.entries())
	{
		const output = await transcriber(segment, {
			...language && { language },
			...mode && { transcript_mode: mode },
			...timestamps && { return_timestamps: 'word' as const },
		})
		const result = Array.isArray(output) ? output[0]! : output

		if (timestamps)
		{
			// Times are relative to the segment
			for (const { text: word, timestamp: [ start, end ] } of result.chunks ?? [])
			{
				words.push({ text: word, timestamp: [ offset + start, offset + (end ?? start) ] })
			}
			text = formatTimestamps(words)
		}
		else
		{
			text = `${text} ${result.text.trim()}`.trim()
		}
		offset += segment.length / SAMPLE_RATE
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
