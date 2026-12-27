// Finds the speakers of one recording. The page terminates the worker afterwards.
import { SAMPLE_RATE } from '~/audio/decode'
import { logInfo, since } from '~/debug/log'
import { setVerbose } from '~/engine/runtime'
import { loadDiarizationModels } from './models'
import { DIARIZATION_MB, diarize } from './pipeline'
import type { DiarizationRequest, DiarizationResponse } from './diarizer'

function send(response: DiarizationResponse)
{
	self.postMessage(response)
}

self.onmessage = async ({ data: { audio, speakers, debug } }: MessageEvent<DiarizationRequest>) =>
{
	try
	{
		setVerbose(debug)
		logInfo('Loading the speaker models on wasm')
		let started = performance.now()
		// Bytes fetched of each model, their sizes are only known once started
		const loaded = [ 0, 0 ]
		const models = await loadDiarizationModels((repo, info) =>
			{
				if (info.status === 'progress_total')
				{
					loaded[repo] = info.loaded
					const progress = Math.min(1, (loaded[0]! + loaded[1]!) / (DIARIZATION_MB * 1e6))
					send({ type: 'progress', step: 'loading', progress })
				}
			})
		logInfo(`Loaded the speaker models in ${since(started)}`)
		started = performance.now()
		send({ type: 'progress', step: 'analysing', progress: 0 })
		const turns = await diarize(audio, SAMPLE_RATE, models, speakers,
			progress => send({ type: 'progress', step: 'analysing', progress }))
		const found = new Set(turns.map(turn => turn.speaker)).size
		logInfo(`Identified speakers in ${since(started)}: ${found} speakers, ${turns.length} turns`
			+ ` (${speakers || 'any number'} asked)`)
		send({ type: 'done', turns })
	}
	catch (error)
	{
		console.error(error)
		send({ type: 'error', message: error instanceof Error ? error.message : String(error) })
	}
}
