import { describe, expect, test } from 'vitest'

import { splitAudio } from '~/audio/split'

describe('splitAudio', () =>
{
	test('keeps short audio whole', () =>
	{
		expect(splitAudio(new Float32Array(100), 100, 10)).toHaveLength(1)
	})

	test('cuts long audio during a pause without losing samples', () =>
	{
		// 15 seconds of sound, silent between 8 s and 8.5 s
		const samples = new Float32Array(1500).fill(1)
		samples.fill(0, 800, 850)

		const segments = splitAudio(samples, 100, 10)

		expect(segments[0]!.length).toBeGreaterThanOrEqual(800)
		expect(segments[0]!.length).toBeLessThanOrEqual(850)
		expect(segments.reduce((total, segment) => total + segment.length, 0)).toBe(1500)
	})
})
