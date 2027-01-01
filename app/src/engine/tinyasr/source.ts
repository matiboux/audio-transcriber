// The engine is only downloaded when a TinyASR model is used, from the files served by the app
import { CACHE_NAME } from '~/models/cache'
import { DIRECTORY, plain, relaxed } from './release'
import type { ReleaseFile } from './release'

async function matches(data: ArrayBuffer, sha256: string): Promise<boolean>
{
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
	return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('') === sha256
}

/** Reads a build stored by the browser, or downloads it. Only the expected code is ever returned. */
async function fetchBuild({ file, sha256 }: ReleaseFile): Promise<ArrayBuffer>
{
	const url = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${DIRECTORY}/${file}`
	const cache = await caches.open(CACHE_NAME)

	const stored = await (await cache.match(url))?.arrayBuffer()
	if (stored && await matches(stored, sha256))
	{
		return stored
	}

	const response = await fetch(url)
	if (!response.ok)
	{
		throw new Error(`Could not download the TinyASR engine: ${response.status}`)
	}
	const data = await response.arrayBuffer()
	if (!await matches(data, sha256))
	{
		throw new Error('The TinyASR engine downloaded is not the expected one')
	}
	await cache.put(url, new Response(data))
	return data
}

/** The faster build when the browser can run it */
export async function fetchEngine(): Promise<ArrayBuffer>
{
	const data = await fetchBuild(relaxed)
	return WebAssembly.validate(data) ? data : fetchBuild(plain)
}
