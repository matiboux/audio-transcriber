// Fetches the files of a TinyASR model, then starts its engine with them
import { cacheModelFiles, CACHE_NAME, deleteOldRevisions, modelFileUrl } from '~/models/cache'
import type { EngineResponse } from '../protocol'
import { fetchEngine } from './source'
import { createTinyAsr } from './tinyasr'

export type TinyAsr = Awaited<ReturnType<typeof createTinyAsr>>

/** Reads a stored file, which is compressed */
async function readFile(url: string): Promise<Uint8Array>
{
	const stored = await (await caches.open(CACHE_NAME)).match(url)
	if (!stored?.body)
	{
		throw new Error(`Missing model file: ${url}`)
	}
	const unpacked = new Response(stored.body.pipeThrough(new DecompressionStream('gzip')))
	return new Uint8Array(await unpacked.arrayBuffer())
}

export async function loadTinyAsr(
	{ repo, revision, files }: { repo: string, revision?: string | undefined, files: readonly string[] },
	send: (response: EngineResponse) => void,
): Promise<TinyAsr>
{
	let loaded = 0
	await cacheModelFiles(repo, files, bytes =>
	{
		loaded += bytes
		send({ type: 'progress', loaded })
	}, revision)
	if (revision)
	{
		await deleteOldRevisions(repo, revision)
	}
	send({ type: 'preparing' })

	const [ wasm, model, vad, paragraphs ] = await Promise.all([
		fetchEngine(),
		...files.map(file => readFile(modelFileUrl(repo, file, revision))),
	]) as [ ArrayBuffer, Uint8Array, Uint8Array, Uint8Array ]

	return createTinyAsr(wasm, { model, vad, paragraphs })
}
