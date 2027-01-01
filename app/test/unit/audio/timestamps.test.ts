import { describe, expect, test } from 'vitest'

import { formatCues, groupWords } from '~/audio/timestamps'
import type { Word } from '~/audio/timestamps'

const formatTimestamps = (words: Word[]) => formatCues(groupWords(words))
const word = (text: string, start: number): Word => ({ text, timestamp: [ start, start + 0.4 ] })

describe('timed lines', () =>
{
	test('starts a line after a sentence or a pause', () =>
	{
		const words = [ word('Hello', 0), word('there.', 0.5), word('How', 1), word('are', 1.5), word('you', 65) ]
		expect(formatTimestamps(words)).toBe('[00:00] Hello there.\n[00:01] How are\n[01:05] you')
	})

	test('does not add spaces in Japanese', () =>
	{
		expect(formatTimestamps([ word('こん', 0), word('にちは', 0.5) ])).toBe('[00:00] こんにちは')
	})

	test('tells when each line ends', () =>
	{
		expect(groupWords([ word('Hello', 0), word('there.', 0.5), word('Bye', 3) ])).toEqual([
			{ start: 0, end: 0.9, text: 'Hello there.' },
			{ start: 3, end: 3.4, text: 'Bye' },
		])
	})

	test('accepts no words', () =>
	{
		expect(formatTimestamps([])).toBe('')
	})
})
