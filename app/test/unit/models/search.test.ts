import { describe, expect, test } from 'vitest'

import { searchItems } from '~/models/search'

const items = [ 'Whisper Tiny Multilingue', 'Whisper Small Précis', 'Moonshine Base Anglais' ]
const search = (query: string) => searchItems(items, query, item => item)

describe('searchItems', () =>
{
	test('keeps everything for an empty query', () =>
	{
		expect(search('  ')).toEqual(items)
	})

	test('ignores case and accents', () =>
	{
		expect(search('PRECIS')).toEqual([ items[1] ])
	})

	test('requires every word, in any order', () =>
	{
		expect(search('tiny whisper')).toEqual([ items[0] ])
		expect(search('whisper anglais')).toEqual([])
	})
})
