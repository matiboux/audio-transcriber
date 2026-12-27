import { describe, expect, test } from 'vitest'

import { buildTurns } from '~/diarization/turns'

const spans = (turns: ReturnType<typeof buildTurns>) =>
	turns.map(({ start, end, speaker }) => [ speaker, Number(start.toFixed(2)), Number(end.toFixed(2)) ])

describe('speaker turns', () =>
{
	test('joins a speaker across short silences and pads without overlap', () =>
	{
		const turns = buildTurns([
			{ speaker: 0, start: 0, end: 2 },
			{ speaker: 0, start: 3, end: 5 },
			{ speaker: 1, start: 5.2, end: 8 },
		], 10)

		expect(spans(turns)).toEqual([ [ 0, 0, 5.1 ], [ 1, 5.1, 8.2 ] ])
	})

	test('hands a very short turn over instead of dropping its words', () =>
	{
		const turns = buildTurns([
			{ speaker: 0, start: 0, end: 4 },
			{ speaker: 1, start: 4, end: 4.3 },
			{ speaker: 0, start: 4.3, end: 8 },
		], 8)

		expect(spans(turns)).toEqual([ [ 0, 0, 8 ] ])
	})

	test('keeps a short answer alone in a silence', () =>
	{
		const turns = buildTurns([
			{ speaker: 0, start: 0, end: 4 },
			{ speaker: 1, start: 8, end: 8.5 },
		], 20)

		expect(turns.map(turn => turn.speaker)).toEqual([ 0, 1 ])
	})

	test('numbers speakers in the order they are heard', () =>
	{
		const turns = buildTurns([
			{ speaker: 2, start: 0, end: 3 },
			{ speaker: 0, start: 3, end: 6 },
		], 6)

		expect(turns.map(turn => turn.speaker)).toEqual([ 0, 1 ])
	})
})
