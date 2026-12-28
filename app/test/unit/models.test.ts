import { describe, expect, test } from 'vitest'

import { i18n } from '~/config'
import { resolveLanguage, speechModels } from '~/models/catalog'
import { defaultModelId, getSpeechModel } from '~/models/ranking'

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

	test('only picks a language the model supports', () =>
	{
		const cohere = getSpeechModel('cohere-transcribe-2-nano')
		expect(resolveLanguage(cohere, 'ja', 'fr')).toBe('ja')
		expect(resolveLanguage(cohere, 'hi', 'fr')).toBeNull()
		expect(resolveLanguage(getSpeechModel('whisper-base'), '', 'fr')).toBe('fr')
		expect(resolveLanguage(getSpeechModel('moonshine-tiny'), 'fr', 'fr')).toBeNull()
	})

	test('lets capable models detect the language unless one was chosen', () =>
	{
		const cohere = getSpeechModel('cohere-transcribe-2')
		expect(resolveLanguage(cohere, '', 'fr')).toBeNull()
		expect(resolveLanguage(cohere, 'de', 'fr')).toBe('de')
	})

	test('falls back to a language of the model when it lacks English', () =>
	{
		expect(resolveLanguage(getSpeechModel('tinyasr-fr-de'), '', 'fr')).toBe('fr')
		expect(resolveLanguage(getSpeechModel('tinyasr-fr-de'), 'de', 'fr')).toBe('de')
		expect(resolveLanguage(getSpeechModel('tinyasr-es-it-pt'), '', 'en')).toBe('es')
	})

	test('credits the author and license of every model', () =>
	{
		for (const { author, license } of speechModels)
		{
			expect(author).toBeTruthy()
			expect(license.url).toMatch(/^https:/)
		}
	})

	test('has translatable descriptions', () =>
	{
		for (const { description } of speechModels)
		{
			expect(Object.keys(i18n.localeKeys.fr)).toContain(description)
		}
	})
})
