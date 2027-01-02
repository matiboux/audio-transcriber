import { describe, expect, test } from 'vitest'

import { speechModels } from '~/models/catalog'
import { countFilters, filterModels, noFilters, parseFilters } from '~/models/filters'
import { largestMemory } from '~/models/ranking'

describe('filterModels', () =>
{
	test('keeps everything without filters', () =>
	{
		expect(filterModels(speechModels, noFilters)).toHaveLength(speechModels.length)
	})

	test('keeps the models able to transcribe a language', () =>
	{
		const french = filterModels(speechModels, { ...noFilters, language: 'fr' })
		expect(french.every(model => model.languages === 'multilingual')).toBe(true)
		// Hindi is not among the languages of Cohere models
		const hindi = filterModels(speechModels, { ...noFilters, language: 'hi' })
		expect(hindi.map(model => model.family)).not.toContain('Cohere')
		// Every model knows English, except the ones made for a few other languages
		expect(speechModels.filter(model => !filterModels(speechModels, { ...noFilters, language: 'en' }).includes(model))
			.map(model => model.id)).toEqual([ 'tinyasr-fr-de', 'tinyasr-es-it-pt' ])
	})

	test('splits models by memory without overlap', () =>
	{
		const light = filterModels(speechModels, { ...noFilters, memory: [ 'light' ] })
		const heavy = filterModels(speechModels, { ...noFilters, memory: [ 'heavy' ] })
		expect(light.length + heavy.length).toBe(speechModels.length)
		expect(light.every(model => largestMemory(model) <= 2)).toBe(true)
	})

	test('keeps the downloaded models, when there are any', () =>
	{
		const filters = { ...noFilters, downloadedOnly: true }
		expect(filterModels(speechModels, filters, [ 'whisper-base' ]).map(model => model.id)).toEqual([ 'whisper-base' ])
		expect(filterModels(speechModels, filters, [])).toHaveLength(speechModels.length)
		expect(countFilters(filters, [])).toBe(0)
	})

	test('requires every chosen capability', () =>
	{
		const found = filterModels(speechModels, { ...noFilters, capabilities: [ 'timestamps', 'language-detection' ] })
		expect(found.map(model => model.family)).toEqual([ 'Cohere', 'Cohere' ])
	})

	test('combines filters', () =>
	{
		const filters = { ...noFilters, families: [ 'Whisper' ], language: 'fr', memory: [ 'heavy' as const ] }
		expect(filterModels(speechModels, filters).map(model => model.id)).toEqual([ 'whisper-small', 'whisper-large-v3-turbo' ])
		expect(countFilters(filters)).toBe(3)
	})
})

describe('parseFilters', () =>
{
	test('reads stored filters back', () =>
	{
		const filters = { ...noFilters, families: [ 'Whisper' ], language: 'fr', memory: [ 'light' as const ], downloadedOnly: true }
		expect(parseFilters(JSON.stringify(filters))).toEqual(filters)
	})

	test('ignores invalid values', () =>
	{
		expect(parseFilters('not json')).toEqual(noFilters)
		expect(parseFilters('null')).toEqual(noFilters)
		expect(parseFilters('{"families":"Whisper","memory":["huge"]}')).toEqual(noFilters)
	})
})
