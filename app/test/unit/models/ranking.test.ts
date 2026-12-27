import { describe, expect, test } from 'vitest'

import { speechModels } from '~/models/catalog'
import { defaultModelId, getSpeechModel, scoreModel, sortModels } from '~/models/ranking'

const ids = (models: { id: string }[]) => models.map(({ id }) => id)

describe('scoreModel', () =>
{
	test('stays between 0 and 100', () =>
	{
		for (const model of speechModels)
		{
			expect(scoreModel(model)).toBeGreaterThanOrEqual(0)
			expect(scoreModel(model)).toBeLessThanOrEqual(100)
		}
	})

	test('rewards a lighter model with equal ratings', () =>
	{
		const model = getSpeechModel('whisper-small')
		expect(scoreModel({ ...model, memoryGB: 1 })).toBeGreaterThan(scoreModel(model))
	})
})

describe('sortModels', () =>
{
	test('puts the best rated or the lightest first', () =>
	{
		expect(sortModels(speechModels, 'size')[0]!.id).toBe('moonshine-tiny')
		expect(sortModels(speechModels, 'accuracy')[0]!.accuracy).toBe(5)
		expect(sortModels(speechModels, 'memory').at(-1)!.id).toBe('cohere-transcribe-2')
	})

	test('does not reorder the catalog itself', () =>
	{
		const before = ids([ ...speechModels ])
		sortModels(speechModels, 'score')
		expect(ids([ ...speechModels ])).toEqual(before)
	})
})

describe('default model', () =>
{
	test('is the best multilingual model within the memory budget', () =>
	{
		const model = getSpeechModel(defaultModelId)

		expect(model.id).toBe('whisper-base')
		expect(model.languages).toBe('multilingual')
		expect(model.memoryGB).toBeLessThanOrEqual(2)
	})
})
