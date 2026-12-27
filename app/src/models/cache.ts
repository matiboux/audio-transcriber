import type { Dtype, SpeechModel } from './catalog'

const suffixes: Record<Dtype, string> = { fp32: '', q4: '_q4', q8: '_quantized' }

/** Cache filled by Transformers.js, read directly to avoid loading the library */
const CACHE_NAME = 'transformers-cache'

/** Stored files of a model, whatever the backend */
async function modelRequests(model: SpeechModel)
{
	const cache = await globalThis.caches?.open(CACHE_NAME)
	const requests = (await cache?.keys() ?? [])
		.filter(request => request.url.includes(`/${model.repo}/`))

	return { cache, requests }
}

/** Whether the weights of a model are already stored by the browser, for any backend */
export async function isModelCached(model: SpeechModel): Promise<boolean>
{
	const urls = (await modelRequests(model)).requests.map(request => request.url)

	const isStored = (file: string) =>
		urls.some(url => url.endsWith(`/onnx/${file}`))

	return Object.values(model.backends).some(({ dtype, dataFiles = [] }) =>
		Object.entries(dtype)
			.map(([ name, type ]) => `${name}${suffixes[type]}.onnx`)
			.concat(dataFiles)
			.every(isStored),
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

/**
 * Stores files of a model where Transformers.js looks for them,
 * without loading anything into memory.
 */
export async function cacheModelFiles(
	repo: string,
	files: readonly string[],
	onBytes: (bytes: number) => void,
): Promise<void>
{
	const cache = await caches.open(CACHE_NAME)

	for (const file of files)
	{
		const url = `https://huggingface.co/${repo}/resolve/main/${file}`
		if (await cache.match(url))
		{
			continue
		}

		const response = await fetch(url)
		// Some configuration files are optional, the weights are not
		if (response.status === 404 && !file.startsWith('onnx/'))
		{
			continue
		}
		if (!response.ok || !response.body)
		{
			throw new Error(`${response.status} ${file}`)
		}

		const counted = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
			transform(chunk, controller)
			{
				onBytes(chunk.byteLength)
				controller.enqueue(chunk)
			},
		}))
		// Only kept once complete, an interrupted download stores nothing
		await cache.put(url, new Response(counted, { headers: response.headers }))
	}
}
