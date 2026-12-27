import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { deleteUnusedModels, markModelUsed } from '~/models/expiry'
import { getSpeechModel } from '~/models/ranking'
import { modelLastUsed } from '~/models/selection'

const DAY_MS = 24 * 60 * 60 * 1000
const tiny = getSpeechModel('whisper-tiny')

let keys: { url: string }[] = []

beforeEach(() =>
{
	modelLastUsed.set({})
	keys = [ { url: `https://huggingface.co/${tiny.repo}/resolve/main/config.json` } ]
	const cache = {
		keys: async () => keys,
		delete: async (request: { url: string }) => { keys = keys.filter(key => key !== request) },
	}
	vi.stubGlobal('caches', { open: async () => cache })
})

afterEach(() => vi.unstubAllGlobals())

describe('deleteUnusedModels', () =>
{
	test('keeps a model used in the last 14 days', async () =>
	{
		markModelUsed(tiny.id, 0)
		await deleteUnusedModels(null, 14 * DAY_MS)
		expect(keys).toHaveLength(1)
	})

	test('deletes a model unused for longer', async () =>
	{
		markModelUsed(tiny.id, 0)
		await deleteUnusedModels(null, 15 * DAY_MS)
		expect(keys).toHaveLength(0)
	})

	test('starts the delay for a download without a date', async () =>
	{
		await deleteUnusedModels(null, 100 * DAY_MS)
		expect(keys).toHaveLength(1)
		expect(modelLastUsed.get()[tiny.id]).toBe(100 * DAY_MS)
	})

	test('keeps the loaded model', async () =>
	{
		markModelUsed(tiny.id, 0)
		await deleteUnusedModels(tiny.id, 15 * DAY_MS)
		expect(keys).toHaveLength(1)
	})
})
