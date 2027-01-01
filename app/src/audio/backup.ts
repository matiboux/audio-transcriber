// Writes a capture to the browser as it goes, so a closed or crashed page does not lose it
import type { Recording, RecordingKind } from './capture'
import { recordingFilename } from './format'
import { withStore } from './store'

/** Chunks are gathered for this long before being written */
const FLUSH_MS = 5000

const SESSION = 'live:'
const CHUNK = 'chunk:'
const LOCK = 'audio-transcriber-capture:'

interface Session
{
	id: string
	startedAt: number
	/** MIME type of each track */
	tracks: Partial<Record<RecordingKind, string>>
}

export interface Backup
{
	write: (kind: RecordingKind, chunk: Blob, type: string) => void
	/** Stops writing and releases the capture, which can then be recovered */
	close: () => Promise<void>
	/** Deletes what was written, once it is saved elsewhere */
	discard: () => Promise<void>
}

export interface Interrupted
{
	id: string
	recordings: Recording[]
}

/** Every key starting with the prefix */
const startingWith = (prefix: string) => IDBKeyRange.bound(prefix, `${prefix}\uffff`)

async function remove(id: string)
{
	await withStore('readwrite', store => store.delete(startingWith(`${CHUNK}${id}:`)))
	await withStore('readwrite', store => store.delete(`${SESSION}${id}`))
}

/**
 * Held for as long as a capture runs, so that other tabs leave it alone.
 * Returns the function releasing it.
 */
function holdLock(id: string): () => void
{
	let release = () => {}
	const held = new Promise<void>(resolve => release = resolve)
	globalThis.navigator?.locks?.request(`${LOCK}${id}`, () => held)
		.catch(error => console.warn(error))
	return release
}

export function createBackup(date = new Date()): Backup
{
	const session: Session = { id: `${date.getTime()}-${Math.random().toString(36).slice(2)}`, startedAt: date.getTime(), tracks: {} }
	const release = holdLock(session.id)
	const pending = new Map<RecordingKind, Blob[]>()
	let written = 0
	let closed = false
	let warned = false
	// Writes happen one after the other
	let queue = Promise.resolve()

	function flush()
	{
		const chunks = [ ...pending ]
		pending.clear()
		if (!chunks.length)
		{
			return queue
		}

		queue = queue.then(async () =>
			{
				await withStore('readwrite', store => store.put(session, `${SESSION}${session.id}`))
				for (const [ kind, blobs ] of chunks)
				{
					// Padded so that keys sort in the order they were written
					const key = `${CHUNK}${session.id}:${kind}:${String(written++).padStart(9, '0')}`
					await withStore('readwrite', store => store.put(new Blob(blobs), key))
				}
			})
			// Recording goes on even when the browser cannot store it
			.catch(error =>
				{
					if (!warned)
					{
						warned = true
						console.warn('[transcriber] The recording could not be backed up:', error)
					}
				})
		return queue
	}

	const timer = setInterval(flush, FLUSH_MS)

	async function close()
	{
		if (!closed)
		{
			closed = true
			clearInterval(timer)
			await flush()
			release()
		}
	}

	return {
		write: (kind, chunk, type) =>
		{
			if (closed || !chunk.size)
			{
				return
			}
			session.tracks[kind] = type
			pending.set(kind, [ ...pending.get(kind) ?? [], chunk ])
		},
		close,
		discard: async () =>
		{
			await close()
			await remove(session.id)
		},
	}
}

async function isRunning(id: string)
{
	const { held = [] } = await globalThis.navigator?.locks?.query() ?? {}
	return held.some(({ name }) => name === `${LOCK}${id}`)
}

/** The latest capture which was never saved, `null` without one */
export async function findInterrupted(): Promise<Interrupted | null>
{
	const sessions = await withStore<Session[]>('readonly', store => store.getAll(startingWith(SESSION)))

	for (const session of sessions.sort((a, b) => b.startedAt - a.startedAt))
	{
		if (await isRunning(session.id))
		{
			continue
		}

		const recordings: Recording[] = []
		for (const [ kind, type ] of Object.entries(session.tracks) as [ RecordingKind, string ][])
		{
			const chunks = await withStore<Blob[]>('readonly', store => store.getAll(startingWith(`${CHUNK}${session.id}:${kind}:`)))
			if (chunks.length)
			{
				const filename = recordingFilename(kind, new Date(session.startedAt), type)
				recordings.push({ kind, blob: new Blob(chunks, { type }), filename })
			}
		}
		if (recordings.length)
		{
			// The mix comes last, as after a capture which ended well
			recordings.sort((a, b) => Number(a.kind === 'combined') - Number(b.kind === 'combined'))
			return { id: session.id, recordings }
		}
		await remove(session.id)
	}

	return null
}

export const discardInterrupted = remove
