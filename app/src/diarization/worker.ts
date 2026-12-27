// Finds the speakers of one recording. The page terminates the worker afterwards.
import { SAMPLE_RATE } from '~/audio/decode'
import '~/engine/runtime'
import { DIARIZATION_MB, loadDiarizationModels } from './models'
import { diarize } from './pipeline'
import type { DiarizationRequest, DiarizationResponse } from './diarizer'

function send(response: DiarizationResponse)
{
	self.postMessage(response)
}

self.onmessage = async ({ data: { audio, speakers } }: MessageEvent<DiarizationRequest>) =>
{
	try
	{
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
		send({ type: 'progress', step: 'analysing', progress: 0 })
		const turns = await diarize(audio, SAMPLE_RATE, models, speakers,
			progress => send({ type: 'progress', step: 'analysing', progress }))
		send({ type: 'done', turns })
	}
	catch (error)
	{
		console.error(error)
		send({ type: 'error', message: error instanceof Error ? error.message : String(error) })
	}
}
