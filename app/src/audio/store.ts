import type { Turn } from '~/diarization/turns'
import type { Recording } from './capture'
import type { Cue } from './timestamps'

const DATABASE = 'audio-transcriber'
const STORE = 'recordings'
const LAST = 'last'
const SPEAKERS = 'speakers'
const TRANSCRIPT = 'transcript'

export interface SavedTranscript
{
	/** Fingerprint of the recording it was made from */
	recording: string
	text: string
	/** Timed lines, for subtitles */
	cues?: Cue[] | undefined
	/** Seconds the transcription took, `null` when it was given up before the end */
	took: number | null
}

/** Speakers found in one recording, for each speaker count asked for */
interface SpeakerCache
{
	recording: string
	version: number
	turns: Record<number, Turn[]>
}

function request<T>(source: IDBRequest<T>): Promise<T>
{
	return new Promise((resolve, reject) =>
		{
			source.onsuccess = () => resolve(source.result)
			source.onerror = () => reject(source.error)
		})
}

export async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T>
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

/** Tells recordings apart by their content, `null` where the browser cannot (insecure origins) */
export async function fingerprint(blob: Blob): Promise<string | null>
{
	if (!globalThis.crypto?.subtle)
	{
		return null
	}
	const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
	return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

async function loadSpeakerCache(recording: string, version: number): Promise<SpeakerCache | null>
{
	const cache = await withStore<SpeakerCache | undefined>('readonly', store => store.get(SPEAKERS))
	return cache?.recording === recording && cache.version === version ? cache : null
}

export async function loadSpeakerTurns(recording: string, speakers: number, version: number): Promise<Turn[] | null>
{
	return (await loadSpeakerCache(recording, version))?.turns[speakers] ?? null
}

export async function loadSavedSpeakerCounts(recording: string, version: number): Promise<number[]>
{
	return Object.keys((await loadSpeakerCache(recording, version))?.turns ?? {}).map(Number)
}

/** Only the speakers of the latest recording are kept, as only that one is */
export async function saveSpeakerTurns(recording: string, speakers: number, version: number, turns: Turn[]): Promise<void>
{
	const previous = await loadSpeakerCache(recording, version)
	const cache: SpeakerCache = { recording, version, turns: { ...previous?.turns, [speakers]: turns } }
	await withStore('readwrite', store => store.put(cache, SPEAKERS))
}

/** Only the transcript of the latest recording is kept, as only that one is */
export async function saveTranscript(transcript: SavedTranscript): Promise<void>
{
	await withStore('readwrite', store => store.put(transcript, TRANSCRIPT))
}

export async function loadTranscript(recording: string): Promise<SavedTranscript | null>
{
	const transcript = await withStore<SavedTranscript | undefined>('readonly', store => store.get(TRANSCRIPT))
	return transcript?.recording === recording ? transcript : null
}
