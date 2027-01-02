import { describe, expect, test } from 'vitest'

import { speechModels } from '~/models/catalog'
import type { SpeechModel } from '~/models/catalog'
import { defaultModelId, getSpeechModel, groupModels, largestMemory, scoreModel, sortModels } from '~/models/ranking'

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
		const model: SpeechModel = getSpeechModel('whisper-small')
		const backends = { wasm: { ...model.backends.wasm!, memoryGB: 0.5 } }
		expect(scoreModel({ ...model, backends })).toBeGreaterThan(scoreModel(model))
	})
})

describe('sortModels', () =>
{
	test('puts the best rated or the lightest first', () =>
	{
		expect(sortModels(speechModels, 'size')[0]!.id).toBe('moonshine-tiny')
		expect(sortModels(speechModels, 'accuracy')[0]!.accuracy).toBe(5)
		expect(sortModels(speechModels, 'memory').at(-1)!.id).toBe('whisper-large-v3-turbo')
	})

	test('does not reorder the catalog itself', () =>
	{
		const before = ids([ ...speechModels ])
		sortModels(speechModels, 'score')
		expect(ids([ ...speechModels ])).toEqual(before)
	})
})

describe('groupModels', () =>
{
	test('puts the selected then the downloaded models first, in the sorted order', () =>
	{
		const sorted = sortModels(speechModels, 'score')
		const downloaded = [ 'whisper-tiny', 'moonshine-base', 'whisper-base' ]
		const grouped = ids(groupModels(sorted, 'whisper-tiny', downloaded))

		expect(grouped[0]).toBe('whisper-tiny')
		expect(grouped.slice(1, 3)).toEqual(ids(sorted).filter(id => id === 'moonshine-base' || id === 'whisper-base'))
		expect(grouped.slice(3)).toEqual(ids(sorted).filter(id => !downloaded.includes(id)))
	})
})

describe('default model', () =>
{
	test('is the best multilingual model within the memory budget', () =>
	{
		const model = getSpeechModel(defaultModelId)

		expect(model.id).toBe('whisper-base')
		expect(model.languages).toBe('multilingual')
		expect(largestMemory(model)).toBeLessThanOrEqual(2)
	})
})
