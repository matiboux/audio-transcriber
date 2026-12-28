import { afterEach, describe, expect, test, vi } from 'vitest'

import { fetchEngine } from '~/engine/tinyasr/source'

afterEach(() => vi.unstubAllGlobals())

describe('fetchEngine', () =>
{
	test('refuses code other than the expected one, without storing it', async () =>
	{
		const put = vi.fn()
		vi.stubGlobal('caches', { open: async () => ({ match: async () => undefined, put }) })
		vi.stubGlobal('fetch', async () => new Response('tampered'))

		await expect(fetchEngine()).rejects.toThrow('not the expected one')
		expect(put).not.toHaveBeenCalled()
	})
})
