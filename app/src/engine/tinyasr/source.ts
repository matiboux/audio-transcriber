// The browser downloads the TinyASR engine from its repository when needed: it is neither committed
// nor served with the app, see README.md
import { CACHE_NAME } from '~/models/cache'

const COMMIT = 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84'

interface Build
{
	file: string
	sha256: string
}

/** Needs relaxed SIMD, which not every browser has */
const relaxed: Build = { file: 'tinyasr-relaxed.wasm', sha256: '02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d' }
const plain: Build = { file: 'tinyasr.wasm', sha256: 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7' }

async function matches(data: ArrayBuffer, sha256: string): Promise<boolean>
{
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
	return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('') === sha256
}

/** Reads a build stored by the browser, or downloads it. Only the expected code is ever returned. */
async function fetchBuild({ file, sha256 }: Build): Promise<ArrayBuffer>
{
	const url = `https://raw.githubusercontent.com/dkaraush/tinyasr/${COMMIT}/web/${file}`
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
