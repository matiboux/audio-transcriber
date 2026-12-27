import type { Dtype, SpeechModel } from './catalog'

const suffixes: Record<Dtype, string> = { fp32: '', q4: '_q4', q8: '_quantized' }

/** Cache filled by Transformers.js, read directly to avoid loading the library */
const CACHE_NAME = 'transformers-cache'

/** Whether the weights of a model are already stored by the browser, for any backend */
export async function isModelCached(model: SpeechModel): Promise<boolean>
{
	if (!globalThis.caches)
	{
		return false
	}

	const cache = await caches.open(CACHE_NAME)
	const urls = (await cache.keys()).map(request => request.url)

	const isStored = (file: string) =>
		urls.some(url => url.includes(`/${model.repo}/`) && url.endsWith(`/onnx/${file}`))

	return Object.values(model.backends).some(({ dtype, dataFiles = [] }) =>
		Object.entries(dtype)
			.map(([ name, type ]) => `${name}${suffixes[type]}.onnx`)
			.concat(dataFiles)
			.every(isStored),
	)
}
