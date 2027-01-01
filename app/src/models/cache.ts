import { speechModels } from './catalog'
import type { Dtype, SpeechModel, Weights } from './catalog'
import { EMBEDDING_REPO, SEGMENTATION_REPO } from '~/diarization/pipeline'

const suffixes: Record<Dtype, string> = { fp32: '', q4: '_q4', q8: '_quantized' }

/** Cache filled by Transformers.js, read directly to avoid loading the library */
export const CACHE_NAME = 'transformers-cache'

/** Weight files a backend needs, as paths in the repository */
export function weightFiles({ dtype, dataFiles = [], files }: Pick<Weights, 'dtype' | 'dataFiles'> & { files?: readonly string[] | undefined }): string[]
{
	if (files)
	{
		return [ ...files ]
	}

	return Object.entries(dtype)
		.map(([ name, type ]) => `${name}${suffixes[type]}.onnx`)
		.concat(dataFiles)
		.map(file => `onnx/${file}`)
}

/** Files named by the catalog, none for the models Transformers.js lists itself */
const namedFiles = (model: SpeechModel) =>
	Object.values(model.backends).flatMap(weights => weights.files ?? [])

const isFile = (url: string, files: readonly string[]) => files.some(file => url.endsWith(`/${file}`))

/** Stored files of the repository of a model */
async function repoRequests(model: SpeechModel)
{
	const cache = await globalThis.caches?.open(CACHE_NAME)
	const requests = (await cache?.keys() ?? [])
		.filter(request => request.url.includes(`/${model.repo}/`))

	return { cache, requests }
}

/**
 * Stored files of a model, whatever the backend. Several models can come from one repository,
 * and share some of its files: those are left to the other models stored.
 */
async function modelRequests(model: SpeechModel)
{
	const { cache, requests } = await repoRequests(model)
	const named = namedFiles(model)
	if (named.length === 0)
	{
		return { cache, requests }
	}

	const others = speechModels
		.filter((other: SpeechModel) => other.repo === model.repo && other.id !== model.id)
		.map(namedFiles)
	const stored = (files: readonly string[]) => requests.some(({ url }) => isFile(url, files))
	// A model is stored once one of the files only it uses is
	const ownFiles = (files: string[], rest: string[][]) => files.filter(file => !rest.some(other => other.includes(file)))
	if (!stored(ownFiles(named, others)))
	{
		return { cache, requests: [] }
	}
	const kept = others.filter(files => stored(ownFiles(files, [ named ]))).flat()

	return { cache, requests: requests.filter(({ url }) => isFile(url, named) && !isFile(url, kept)) }
}

/** Whether the weights of a model are already stored by the browser, for any backend */
export async function isModelCached(model: SpeechModel): Promise<boolean>
{
	const urls = (await repoRequests(model)).requests.map(request => request.url)

	return Object.values(model.backends).some(weights =>
		weightFiles(weights).every(file => urls.some(url => url.endsWith(model.revision
			? `/resolve/${model.revision}/${file}`
			: `/${file}`))),
	)
}

/** Whether any file of a model is stored, even from an interrupted download */
export async function hasModelFiles(model: SpeechModel): Promise<boolean>
{
	return (await modelRequests(model)).requests.length > 0
}

export async function deleteModelFiles(model: SpeechModel): Promise<void>
{
	const { cache, requests } = await modelRequests(model)
	await Promise.all(requests.map(request => cache!.delete(request)))
}

/** Deletes the stored weights that no backend uses, which earlier downloads fetched by mistake */
export async function deleteUnusedWeights(model: SpeechModel): Promise<void>
{
	const { cache, requests } = await modelRequests(model)
	const used = Object.values(model.backends).flatMap(weightFiles)
	await Promise.all(requests
		.filter(({ url }) => url.includes('/onnx/') && !used.some(file => url.endsWith(`/${file}`)))
		.map(request => cache!.delete(request)))
}

/** Deletes the stored files of other revisions of a repository, which nothing reads anymore */
export async function deleteOldRevisions(repo: string, revision: string): Promise<void>
{
	const cache = await caches.open(CACHE_NAME)
	const current = modelFileUrl(repo, '', revision)
	await Promise.all((await cache.keys())
		.filter(({ url }) => url.startsWith(`https://huggingface.co/${repo}/resolve/`) && !url.startsWith(current))
		.map(request => cache.delete(request)))
}

/** Writing many small chunks to the cache is slow in some browsers */
const BLOCK_BYTES = 4e6

/** Gathers the chunks of a download into large blocks, counting bytes as they arrive */
function inBlocks(onBytes: (bytes: number) => void)
{
	let chunks: Uint8Array[] = []
	let size = 0

	const send = (controller: TransformStreamDefaultController<Uint8Array>) =>
	{
		const block = new Uint8Array(size)
		let at = 0
		for (const chunk of chunks)
		{
			block.set(chunk, at)
			at += chunk.byteLength
		}
		chunks = []
		size = 0
		controller.enqueue(block)
	}

	return new TransformStream<Uint8Array, Uint8Array>({
		transform(chunk, controller)
		{
			onBytes(chunk.byteLength)
			chunks.push(chunk)
			size += chunk.byteLength
			if (size >= BLOCK_BYTES)
			{
				send(controller)
			}
		},
		flush(controller)
		{
			if (size)
			{
				send(controller)
			}
		},
	})
}

export const modelFileUrl = (repo: string, file: string, revision = 'main') =>
	`https://huggingface.co/${repo}/resolve/${revision}/${file}`

/**
 * Stores files of a model where Transformers.js looks for them,
 * without loading anything into memory. Returns how many had to be fetched.
 */
export async function cacheModelFiles(
	repo: string,
	files: readonly string[],
	onBytes: (bytes: number) => void,
	revision?: string,
): Promise<number>
{
	let fetched = 0
	const cache = await caches.open(CACHE_NAME)

	for (const file of files)
	{
		const url = modelFileUrl(repo, file, revision)
		if (await cache.match(url))
		{
			continue
		}

		const response = await fetch(url)
		// Some configuration files are optional, the weights are not
		if (response.status === 404 && !file.startsWith('onnx/') && !file.startsWith('models/'))
		{
			continue
		}
		if (!response.ok || !response.body)
		{
			throw new Error(`${response.status} ${file}`)
		}

		const counted = response.body.pipeThrough(inBlocks(onBytes))
		// Only kept once complete, an interrupted download stores nothing
		await cache.put(url, new Response(counted, { headers: response.headers }))
		fetched++
	}

	return fetched
}

/** Whether both speaker models are already stored by the browser */
export async function isDiarizationCached(): Promise<boolean>
{
	const cache = await globalThis.caches?.open(CACHE_NAME)
	const urls = (await cache?.keys() ?? []).map(request => request.url)

	return [ SEGMENTATION_REPO, EMBEDDING_REPO ].every(repo =>
		urls.some(url => url.includes(`/${repo}/`) && url.endsWith('/onnx/model.onnx')),
	)
}
