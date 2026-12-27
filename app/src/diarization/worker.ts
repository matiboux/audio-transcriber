// Finds the speakers of one recording. The page terminates the worker afterwards.
import { SAMPLE_RATE } from '~/audio/decode'
import { logInfo, since } from '~/debug/log'
import { setVerbose } from '~/engine/runtime'
import type { Backend } from '~/models/catalog'
import { loadDiarizationModels } from './models'
import { DIARIZATION_MB, diarize } from './pipeline'
import type { DiarizationRequest, DiarizationResponse } from './diarizer'
import type { Turn } from './turns'

function send(response: DiarizationResponse)
{
	self.postMessage(response)
}

async function identify(audio: Float32Array, speakers: number, voiceDevice: Backend)
{
	logInfo(`Loading the speaker models, voices compared on ${voiceDevice}`)
	let started = performance.now()
	// Bytes fetched of each model, their sizes are only known once started
	const loaded = [ 0, 0 ]
	const models = await loadDiarizationModels(voiceDevice, (repo, info) =>
		{
			if (info.status === 'progress_total')
			{
				loaded[repo] = info.loaded
				const progress = Math.min(1, (loaded[0]! + loaded[1]!) / (DIARIZATION_MB * 1e6))
				send({ type: 'progress', step: 'loading', progress })
			}
		})
	logInfo(`Loaded the speaker models in ${since(started)}`)
	send({ type: 'loaded', device: voiceDevice })

	started = performance.now()
	send({ type: 'progress', step: 'analysing', progress: 0 })
	const turns = await diarize(audio, SAMPLE_RATE, models, speakers,
		progress => send({ type: 'progress', step: 'analysing', progress }))
	const found = new Set(turns.map(turn => turn.speaker)).size
	const { speech, features, voices } = models.times
	logInfo(`Identified speakers in ${since(started)}: ${found} speakers, ${turns.length} turns`
		+ ` (${speakers || 'any number'} asked). Finding speech ${speech.toFixed(1)} s,`
		+ ` preparing voices ${features.toFixed(1)} s, comparing voices ${voices.toFixed(1)} s on ${voiceDevice}`)

	return turns
}

self.onmessage = async ({ data: { audio, speakers, debug, webgpu } }: MessageEvent<DiarizationRequest>) =>
{
	try
	{
		setVerbose(debug)
		let turns: Turn[]
		try
		{
			turns = await identify(audio, speakers, webgpu ? 'webgpu' : 'wasm')
		}
		catch (error)
		{
			if (!webgpu)
			{
				throw error
			}
			console.warn('[transcriber] Speaker identification failed on webgpu, trying wasm:', error)
			turns = await identify(audio, speakers, 'wasm')
		}
		send({ type: 'done', turns })
	}
	catch (error)
	{
		console.error(error)
		send({ type: 'error', message: error instanceof Error ? error.message : String(error) })
	}
}
