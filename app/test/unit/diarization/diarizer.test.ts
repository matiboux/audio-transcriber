import { describe, expect, test } from 'vitest'

import { createDiarizer } from '~/diarization/diarizer'
import type { DiarizationResponse } from '~/diarization/diarizer'
import { CancelledError } from '~/engine/engine'

function setup()
{
	const workers: any[] = []
	const diarizer = createDiarizer(() =>
		{
			const worker = {
				terminated: false,
				onmessage: null as any,
				onerror: null as any,
				terminate() { this.terminated = true },
				postMessage() {},
				reply(data: DiarizationResponse) { this.onmessage({ data }) },
			}
			workers.push(worker)
			return worker
		})
	return { diarizer, workers }
}

describe('diarizer', () =>
{
	test('returns the turns and frees the worker', async () =>
	{
		const { diarizer, workers } = setup()
		const turns = [ { start: 0, end: 1, speaker: 0 } ]
		const result = diarizer.run(new Float32Array(1), 0, () => {})
		workers[0].reply({ type: 'done', turns })

		expect(await result).toEqual(turns)
		expect(workers[0].terminated).toBe(true)
	})

	test('stops the worker when cancelled', async () =>
	{
		const { diarizer, workers } = setup()
		const result = diarizer.run(new Float32Array(1), 0, () => {})
		diarizer.cancel()

		await expect(result).rejects.toBeInstanceOf(CancelledError)
		expect(workers[0].terminated).toBe(true)
	})
})
