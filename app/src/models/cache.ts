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
