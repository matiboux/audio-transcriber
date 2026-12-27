import { afterEach, describe, expect, test, vi } from 'vitest'

import { loadRecordings, saveRecordings } from '~/audio/store'

/** Just enough of IndexedDB for one store */
function stubDatabase(failWrites = false)
{
	const values = new Map<string, unknown>()
	const later = <T>(target: T, run: (target: any) => void) =>
	{
		setTimeout(() => run(target))
		return target
	}
	const database = {
		createObjectStore: () => {},
		close: () => {},
		transaction: () =>
		{
			const transaction: any = { error: new Error('QuotaExceededError') }
			transaction.objectStore = () => ({
				put: (value: unknown, key: string) =>
				{
					if (!failWrites)
					{
						values.set(key, value)
					}
					return later({} as any, request => request.onsuccess())
				},
				get: (key: string) => later({ result: values.get(key) } as any, request => request.onsuccess()),
			})
			setTimeout(() => setTimeout(() => failWrites ? transaction.onabort() : transaction.oncomplete()))
			return transaction
		},
	}
	vi.stubGlobal('indexedDB', { open: () => later({ result: database } as any, request => request.onsuccess()) })
}

afterEach(() => vi.unstubAllGlobals())

const recording = { kind: 'microphone' as const, blob: new Blob([ 'abc' ]), filename: 'a.webm' }

describe('recording store', () =>
{
	test('gives back the saved recordings', async () =>
	{
		stubDatabase()
		expect(await loadRecordings()).toEqual([])

		await saveRecordings([ recording ])
		expect(await loadRecordings()).toEqual([ recording ])
	})

	test('reports a write that could not be committed', async () =>
	{
		stubDatabase(true)
		await expect(saveRecordings([ recording ])).rejects.toThrow('QuotaExceededError')
	})
})
