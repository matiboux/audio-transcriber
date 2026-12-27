import { beforeEach, describe, expect, test } from 'vitest'

import { countTranscription, fundingOpen, fundingSeen, openFunding, transcriptionCount } from '~/funding/funding'

beforeEach(() =>
{
	transcriptionCount.set(0)
	fundingSeen.set(false)
	fundingOpen.set(false)
})

describe('asking for support', () =>
{
	test('waits for the fifth transcription, leaving out those given up', () =>
	{
		countTranscription()()
		for (let i = 0; i < 4; i++)
		{
			countTranscription()
		}
		expect(transcriptionCount.get()).toBe(4)
		expect(fundingOpen.get()).toBe(false)

		countTranscription()
		expect(fundingOpen.get()).toBe(true)
	})

	test('happens only once, having been seen on demand included', () =>
	{
		openFunding()
		fundingOpen.set(false)

		for (let i = 0; i < 6; i++)
		{
			countTranscription()
		}
		expect(fundingOpen.get()).toBe(false)
	})
})
