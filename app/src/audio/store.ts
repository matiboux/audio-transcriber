import type { Recording } from './capture'

const DATABASE = 'audio-transcriber'
const STORE = 'recordings'
const LAST = 'last'

function request<T>(source: IDBRequest<T>): Promise<T>
{
	return new Promise((resolve, reject) =>
		{
			source.onsuccess = () => resolve(source.result)
			source.onerror = () => reject(source.error)
		})
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T>
{
	const opening = indexedDB.open(DATABASE, 1)
	opening.onupgradeneeded = () => opening.result.createObjectStore(STORE)
	const database = await request(opening)

	try
	{
		const transaction = database.transaction(STORE, mode)
		const committed = new Promise<void>((resolve, reject) =>
			{
				transaction.oncomplete = () => resolve()
				// Writing can still fail at commit time, for lack of space
				transaction.onabort = () => reject(transaction.error)
			})
		const [ result ] = await Promise.all([ request(run(transaction.objectStore(STORE))), committed ])
		return result
	}
	finally
	{
		database.close()
	}
}

/** Keeps the last recordings in the browser, so a page reload does not lose them */
export async function saveRecordings(recordings: Recording[]): Promise<void>
{
	await withStore('readwrite', store => store.put(recordings, LAST))
}

export async function loadRecordings(): Promise<Recording[]>
{
	return await withStore<Recording[] | undefined>('readonly', store => store.get(LAST)) ?? []
}
