// Runs one model. The page terminates the worker to free its memory.
import { InterruptableStoppingCriteria, pipeline } from '@huggingface/transformers'
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'

import { SAMPLE_RATE } from '~/audio/decode'
import { formatDuration } from '~/audio/format'
import { splitAudio } from '~/audio/split'
import { logDebug, logInfo, since } from '~/debug/log'
import { formatCues, groupWords } from '~/audio/timestamps'
import type { Cue, Word } from '~/audio/timestamps'
import { trackGpuMemory } from '~/debug/usage'
import type { GpuUsage } from '~/debug/usage'
import type { EngineRequest, EngineResponse } from './protocol'
import { setVerbose } from './runtime'
import { loadTinyAsr } from './tinyasr/load'
import type { TinyAsr } from './tinyasr/load'

let transcriber: AutomaticSpeechRecognitionPipeline | null = null
/** Set instead for TinyASR, which has its own engine */
let tinyAsr: TinyAsr | null = null

/** Also notes when tokens come out, which tells where the time of a part goes */
class Stopping extends InterruptableStoppingCriteria
{
	tokens = 0
	firstAt = 0

	override _call(...args: Parameters<InterruptableStoppingCriteria['_call']>)
	{
		if (!this.tokens++)
		{
			this.firstAt = performance.now()
		}
		return super._call(...args)
	}
}

const stopping = new Stopping()

/** Set when benchmarking */
let gpuUsage: (() => GpuUsage) | null = null

function send(response: EngineResponse)
{
	const measured = response.type === 'ready' || response.type === 'partial' || response.type === 'done'
	self.postMessage(measured && gpuUsage ? { ...response, usage: gpuUsage() } : response)
}

async function handle(request: EngineRequest)
{
	if (request.type === 'load')
	{
		setVerbose(request.debug)
		// Before the model creates its buffers
		gpuUsage = request.benchmark && request.backend === 'webgpu' ? trackGpuMemory() : null
		const name = `${request.repo} on ${request.backend} (${Object.values(request.dtype).join(', ')})`
		logInfo(`Loading ${name}`)
		const started = performance.now()
		if (request.runtime === 'tinyasr')
		{
			tinyAsr = await loadTinyAsr(request, send)
			logInfo(`Loaded ${name} in ${since(started)}`)
			send({ type: 'ready' })
			return
		}
		let preparing = false
		transcriber = await pipeline('automatic-speech-recognition', request.repo, {
			device: request.backend,
			dtype: request.dtype,
			progress_callback: info =>
			{
				if (info.status === 'progress_total')
				{
					send({ type: 'progress', loaded: info.loaded })
					const read = (file: string) =>
					{
						const { loaded = 0, total = 0 } = info.files[file] ?? {}
						return total > 0 && loaded >= total
					}
					if (!preparing && request.files.every(read))
					{
						preparing = true
						send({ type: 'preparing' })
					}
				}
			},
		})
		logInfo(`Loaded ${name} in ${since(started)}`)
		send({ type: 'ready' })
		return
	}

	if (!transcriber && !tinyAsr)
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
	const { audio, language, options: { mode, timestamps, turns } } = request
	// Speaker turns are transcribed apart, the whole recording is a single part without them
	const parts = (turns ?? [ { start: 0, end: audio.length / SAMPLE_RATE, label: null } ]).flatMap(turn =>
		{
			let offset = turn.start
			const slice = audio.subarray(Math.round(turn.start * SAMPLE_RATE), Math.round(turn.end * SAMPLE_RATE))
			return splitAudio(slice, SAMPLE_RATE).map(segment =>
				{
					const part = { segment, offset, turn }
					offset += segment.length / SAMPLE_RATE
					return part
				})
		})
	const wordTimes = turns ? undefined : timestamps
	const words: Word[] = []
	const lines: { turn: object, start: string, label: string, text: string }[] = []
	let text = ''
	// Timed lines, for subtitles: only with speaker turns or timestamps
	let cues: Cue[] = []
	// Parts differ a lot in length, so progress is measured in audio rather than in parts
	const length = parts.reduce((sum, part) => sum + part.segment.length, 0)
	let processed = 0
	// Tokens written by the decoder alone and the time they took, models without one have none
	let decoded = 0
	let decoding = 0
	const seconds = length / SAMPLE_RATE
	const started = performance.now()
	logInfo(`Transcribing ${seconds.toFixed(1)} s of audio in ${parts.length} parts`
		+ ` (language: ${language ?? 'auto'}${turns ? `, ${turns.length} speaker turns` : ''})`)
	send({ type: 'partial', text, done: 0, total: parts.length, progress: 0 })
	for (const [ index, { segment, offset, turn } ] of parts.entries())
	{
		// Some models write nothing at all for less than a second
		const input = segment.length < SAMPLE_RATE ? new Float32Array(SAMPLE_RATE) : segment
		if (input !== segment)
		{
			input.set(segment)
		}
		const partStarted = performance.now()
		stopping.tokens = 0
		// TinyASR always knows the language and the time of each word
		const output = tinyAsr ? tinyAsr(input, language!) : await transcriber!(input, {
			stopping_criteria: stopping,
			...language && { language },
			...mode && { transcript_mode: mode },
			...wordTimes && { return_timestamps: wordTimes === 'word' ? 'word' as const : true },
		})
		// Lets a pending cancel message in, the processor can run without ever pausing
		await new Promise(resolve => setTimeout(resolve))
		if (stopping.interrupted)
		{
			logInfo(`Transcription cancelled after ${since(started)}, ${index} of ${parts.length} parts done`)
			send({ type: 'cancelled' })
			return
		}
		const result = Array.isArray(output) ? output[0]! : output
		const said = result.text.trim()

		if (turn.label !== null)
		{
			// Each part apart, a whole turn can be too long to be read at once
			if (said)
			{
				cues.push({ start: offset, end: offset + segment.length / SAMPLE_RATE, text: `${turn.label}: ${said}` })
			}

			const last = lines.at(-1)
			if (last?.turn === turn)
			{
				last.text = `${last.text} ${said}`.trim()
			}
			else if (said)
			{
				lines.push({ turn, start: formatDuration(turn.start), label: turn.label, text: said })
			}
			text = lines.map(line => `[${line.start}] ${line.label}: ${line.text}`).join('\n')
		}
		else if (wordTimes)
		{
			const duration = segment.length / SAMPLE_RATE
			// Times are relative to the segment
			// Words or phrases, the last phrase of a segment may have no end
			for (const { text: word, timestamp: [ start, end ] } of result.chunks ?? [])
			{
				words.push({ text: word, timestamp: [ offset + start, offset + (end ?? duration) ] })
			}
			cues = groupWords(words)
			text = formatCues(cues)
		}
		else
		{
			text = `${text} ${said}`.trim()
		}
		// The first token comes after preparing the audio and encoding it, the others from the decoder alone
		const elapsed = (performance.now() - stopping.firstAt) / 1000
		const rate = (stopping.tokens - 1) / elapsed
		if (stopping.tokens > 1)
		{
			decoded += stopping.tokens - 1
			decoding += elapsed
		}
		logDebug(`Part ${index + 1} of ${parts.length}: ${(segment.length / SAMPLE_RATE).toFixed(1)} s of audio in ${since(partStarted)}`
			+ (stopping.tokens > 1
				? `, first token after ${((stopping.firstAt - partStarted) / 1000).toFixed(2)} s,`
					+ ` then ${stopping.tokens - 1} tokens at ${rate.toFixed(1)} tokens/s`
				: ''))
		processed += segment.length
		send({ type: 'partial', text, done: index + 1, total: parts.length, progress: processed / length, ...cues.length > 0 && { cues }, ...decoding > 0 && { tokensPerSecond: decoded / decoding } })
	}
	const speed = seconds / ((performance.now() - started) / 1000)
	logInfo(`Transcribed in ${since(started)}, ${speed.toFixed(1)}× real time`)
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
