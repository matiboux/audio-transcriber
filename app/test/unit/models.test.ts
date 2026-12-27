import { describe, expect, test } from 'vitest'

import { i18n } from '~/config'
import { defaultModelId, getSpeechModel, speechModels } from '~/models/catalog'

describe('speech model catalog', () =>
{
	test('has unique ids', () =>
	{
		expect(new Set(speechModels.map(({ id }) => id)).size).toBe(speechModels.length)
	})

	test('falls back to the default model for unknown ids', () =>
	{
		expect(getSpeechModel('removed-model').id).toBe(defaultModelId)
	})

	test('has translatable descriptions', () =>
	{
		for (const { description } of speechModels)
		{
			expect(Object.keys(i18n.localeKeys.fr)).toContain(description)
		}
	})
})
