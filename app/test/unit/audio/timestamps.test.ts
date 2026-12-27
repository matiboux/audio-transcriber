import { describe, expect, test } from 'vitest'

import { formatTimestamps } from '~/audio/timestamps'
import type { Word } from '~/audio/timestamps'

const word = (text: string, start: number): Word => ({ text, timestamp: [ start, start + 0.4 ] })

describe('formatTimestamps', () =>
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

	test('accepts no words', () =>
	{
		expect(formatTimestamps([])).toBe('')
	})
})
