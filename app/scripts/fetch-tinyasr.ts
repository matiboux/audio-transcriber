// Downloads the TinyASR engine and its license into public/, to be served with the app
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { COMMIT, DIRECTORY, license, plain, relaxed } from '../src/engine/tinyasr/release.ts'

const target = join(import.meta.dirname ?? dirname(fileURLToPath(import.meta.url)), '../public', DIRECTORY)

const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

await mkdir(target, { recursive: true })

// Engines of other commits would be published too
for (const name of await readdir(dirname(target)))
{
	if (name !== COMMIT)
	{
		await rm(join(dirname(target), name), { recursive: true })
	}
}

for (const { source, file, sha256 } of [ relaxed, plain, license ])
{
	const path = join(target, file)
	const stored = await readFile(path).catch(() => null)
	if (stored && hash(stored) === sha256)
	{
		continue
	}

	const url = `https://raw.githubusercontent.com/dkaraush/tinyasr/${COMMIT}/${source}`
	const response = await fetch(url)
	if (!response.ok)
	{
		throw new Error(`Could not download ${url}: ${response.status}`)
	}
	const data = new Uint8Array(await response.arrayBuffer())
	if (hash(data) !== sha256)
	{
		throw new Error(`Unexpected checksum for ${url}`)
	}
	await writeFile(path, data)
	console.log(`Downloaded TinyASR ${file}`)
}
