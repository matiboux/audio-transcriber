import { describe, expect, test } from 'vitest'

import { createEstimator } from '~/audio/eta'

function setup()
{
	let time = 0
	const estimator = createEstimator(() => time)
	const at = (seconds: number, progress: number) =>
	{
		time = seconds * 1000
		estimator.update(progress)
		return estimator.remaining()
	}
	return { estimator, at, wait: (seconds: number) => time += seconds * 1000 }
}

describe('time remaining', () =>
{
	test('follows the speed seen so far', () =>
	{
		const { at } = setup()

		expect(at(0, 0)).toBeNull()
		expect(at(10, 0.25)).toBe(30)
		expect(at(20, 0.5)).toBe(20)
	})

	test('counts down between two reports', () =>
	{
		const { at, estimator, wait } = setup()
		at(0, 0)
		at(10, 0.5)

		wait(4)
		expect(estimator.remaining()).toBe(6)
		wait(60)
		expect(estimator.remaining()).toBe(0)
	})

	test('says nothing too early, near the end, or after starting over', () =>
	{
		const { at } = setup()
		at(0, 0)

		expect(at(1, 0.1)).toBeNull()
		expect(at(10, 0.995)).toBeNull()
		expect(at(11, 0.2)).toBeNull()
	})
})
