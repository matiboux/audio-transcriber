import { describe, expect, test } from 'vitest'

import { diarize } from '~/diarization/pipeline'
import type { DiarizationModels } from '~/diarization/pipeline'

const RATE = 100

/** Audio whose samples name the person talking, 0 for silence */
function audio(...parts: [ person: number, seconds: number ][])
{
	return Float32Array.from(parts.flatMap(([ person, seconds ]) => new Array(seconds * RATE).fill(person)))
}

/** Takes anyone talking for the same speaker of a window, as the real model may */
const models: DiarizationModels = {
	segment: async window => Array.from({ length: 100 }, (_, frame) => window[frame * 10] ? 1 : 0),
	embed: async samples => Float32Array.from(samples[0] === 1 ? [ 1, 0 ] : [ 0, 1 ]),
}

describe('diarization', () =>
{
	test('tells apart two people the segmentation takes for one, across windows', async () =>
	{
		const turns = await diarize(audio([ 1, 4 ], [ 0, 1 ], [ 2, 4 ], [ 0, 1 ], [ 1, 4 ]), RATE, models)

		expect(turns.map(turn => turn.speaker)).toEqual([ 0, 1, 0 ])
		expect(turns[1]!.start).toBeCloseTo(4.8)
		expect(turns[1]!.end).toBeCloseTo(9.2)
	})

	test('finds no turn in silence', async () =>
	{
		expect(await diarize(audio([ 0, 12 ]), RATE, models)).toEqual([])
	})

	test('reports its progress up to the end', async () =>
	{
		const progress: number[] = []
		await diarize(audio([ 1, 25 ]), RATE, models, 0, value => progress.push(value))

		expect(progress).toEqual([ 0.4, 0.8, 1 ])
	})
})
