// Runs one model. The page terminates the worker to free its memory.
import { InterruptableStoppingCriteria, pipeline } from '@huggingface/transformers'
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'

import { SAMPLE_RATE } from '~/audio/decode'
import { splitAudio } from '~/audio/split'
import { formatTimestamps } from '~/audio/timestamps'
import type { Word } from '~/audio/timestamps'
import type { EngineRequest, EngineResponse } from './protocol'
import './runtime'

let transcriber: AutomaticSpeechRecognitionPipeline | null = null
const stopping = new InterruptableStoppingCriteria()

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
					send({ type: 'progress', loaded: info.loaded })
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

	if (request.type === 'cancel')
	{
		// Cuts the generation short, the loop below then gives up
		stopping.interrupt()
		return
	}

	stopping.reset()
	const { language, options: { mode, timestamps } } = request
	const segments = splitAudio(request.audio, SAMPLE_RATE)
	const words: Word[] = []
	let offset = 0
	let text = ''
	for (const [ index, segment ] of segments.entries())
	{
		const output = await transcriber(segment, {
			stopping_criteria: stopping,
			...language && { language },
			...mode && { transcript_mode: mode },
			...timestamps && { return_timestamps: timestamps === 'word' ? 'word' as const : true },
		})
		// Lets a pending cancel message in, the processor can run without ever pausing
		await new Promise(resolve => setTimeout(resolve))
		if (stopping.interrupted)
		{
			send({ type: 'cancelled' })
			return
		}
		const result = Array.isArray(output) ? output[0]! : output

		const duration = segment.length / SAMPLE_RATE
		if (timestamps)
		{
			// Times are relative to the segment
			// Words or phrases, the last phrase of a segment may have no end
			for (const { text: word, timestamp: [ start, end ] } of result.chunks ?? [])
			{
				words.push({ text: word, timestamp: [ offset + start, offset + (end ?? duration) ] })
			}
			text = formatTimestamps(words)
		}
		else
		{
			text = `${text} ${result.text.trim()}`.trim()
		}
		offset += duration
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
