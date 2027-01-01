import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { createBackup, discardInterrupted, findInterrupted } from '~/audio/backup'

beforeEach(() =>
{
	vi.stubGlobal('indexedDB', new IDBFactory())
	const held = new Set<string>()
	vi.stubGlobal('navigator', {
		locks: {
			request: async (name: string, run: () => Promise<void>) =>
			{
				held.add(name)
				await run()
				held.delete(name)
			},
			query: async () => ({ held: [ ...held ].map(name => ({ name })) }),
		},
	})
})

afterEach(() => vi.unstubAllGlobals())

describe('capture backup', () =>
{
	test('gives back a capture which was not saved', async () =>
	{
		const backup = createBackup(new Date('2027-01-01T10:00:00Z'))
		backup.write('combined', new Blob([ 'mix' ]), 'audio/webm')
		backup.write('microphone', new Blob([ 'ab' ]), 'audio/webm')
		backup.write('microphone', new Blob([ 'cd' ]), 'audio/webm')
		await backup.close()

		const found = await findInterrupted()
		expect(found!.recordings.map(({ kind }) => kind)).toEqual([ 'microphone', 'combined' ])
		expect(found!.recordings[0]!.filename).toBe('2027-01-01_10-00-00_microphone_recording.webm')
		expect(await found!.recordings[0]!.blob.text()).toBe('abcd')

		await discardInterrupted(found!.id)
		expect(await findInterrupted()).toBeNull()
	})

	test('leaves a capture still running alone', async () =>
	{
		vi.useFakeTimers({ toFake: [ 'setInterval', 'clearInterval' ] })
		const backup = createBackup()
		backup.write('microphone', new Blob([ 'ab' ]), 'audio/webm')
		await vi.advanceTimersByTimeAsync(5000)

		expect(await findInterrupted()).toBeNull()

		vi.useRealTimers()
		await backup.close()
		expect(await findInterrupted()).not.toBeNull()
	})

	test('deletes a capture saved elsewhere', async () =>
	{
		const backup = createBackup()
		backup.write('microphone', new Blob([ 'ab' ]), 'audio/webm')
		await backup.discard()

		expect(await findInterrupted()).toBeNull()
	})
})
