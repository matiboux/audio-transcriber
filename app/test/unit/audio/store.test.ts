import { afterEach, describe, expect, test, vi } from 'vitest'

import { fingerprint, loadRecordings, loadSavedSpeakerCounts, loadSpeakerTurns, loadTranscript, saveRecordings, saveSpeakerTurns, saveTranscript } from '~/audio/store'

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

describe('transcript store', () =>
{
	test('gives back the transcript of the same recording only', async () =>
	{
		stubDatabase()
		const transcript = { recording: 'a', text: 'Hello', took: 3 }
		await saveTranscript(transcript)

		expect(await loadTranscript('a')).toEqual(transcript)
		expect(await loadTranscript('b')).toBeNull()
	})
})

describe('speaker cache', () =>
{
	const turns = [ { start: 0, end: 2, speaker: 0 } ]

	test('gives back the speakers of the same recording and setting only', async () =>
	{
		stubDatabase()
		await saveSpeakerTurns('a', 0, 1, turns)
		await saveSpeakerTurns('a', 2, 1, [])

		expect(await loadSpeakerTurns('a', 0, 1)).toEqual(turns)
		expect(await loadSpeakerTurns('a', 2, 1)).toEqual([])
		expect(await loadSavedSpeakerCounts('a', 1)).toEqual([ 0, 2 ])
		expect(await loadSpeakerTurns('a', 3, 1)).toBeNull()
		expect(await loadSpeakerTurns('b', 0, 1)).toBeNull()
		expect(await loadSpeakerTurns('a', 0, 2)).toBeNull()
	})

	test('drops the speakers of the previous recording', async () =>
	{
		stubDatabase()
		await saveSpeakerTurns('a', 0, 1, turns)
		await saveSpeakerTurns('b', 0, 1, turns)

		expect(await loadSpeakerTurns('a', 0, 1)).toBeNull()
	})

	test('tells recordings of the same size apart', async () =>
	{
		expect(await fingerprint(new Blob([ 'abc' ]))).not.toBe(await fingerprint(new Blob([ 'abd' ])))
		expect(await fingerprint(new Blob([ 'abc' ]))).toBe(await fingerprint(new Blob([ 'abc' ])))
	})
})
