import { afterEach, describe, expect, test, vi } from 'vitest'

import { deleteModelFiles, hasModelFiles, isModelCached } from '~/models/cache'
import { getSpeechModel } from '~/models/ranking'

function stubCache(files: string[])
{
	let keys = files.map(file => ({ url: `https://huggingface.co/${file}` }))
	const cache = {
		keys: async () => keys,
		delete: async (request: { url: string }) => { keys = keys.filter(key => key !== request) },
	}
	vi.stubGlobal('caches', { open: async () => cache })
	return () => keys.map(key => key.url)
}

afterEach(() => vi.unstubAllGlobals())

describe('isModelCached', () =>
{
	const model = getSpeechModel('parakeet-ctc-0.6b')
	const onnx = `${model.repo}/resolve/main/onnx`

	test('needs the data files along with the model', async () =>
	{
		stubCache([ `${onnx}/model_q4.onnx` ])
		expect(await isModelCached(model)).toBe(false)

		stubCache([ `${onnx}/model_q4.onnx`, `${onnx}/model_q4.onnx_data` ])
		expect(await isModelCached(model)).toBe(true)
	})
})

describe('deleteModelFiles', () =>
{
	test('removes the files of that model only', async () =>
	{
		const tiny = getSpeechModel('whisper-tiny')
		const other = `${tiny.repo}_timestamped/resolve/main/config.json`
		const remaining = stubCache([ `${tiny.repo}/resolve/main/config.json`, other ])

		expect(await hasModelFiles(tiny)).toBe(true)
		await deleteModelFiles(tiny)

		expect(await hasModelFiles(tiny)).toBe(false)
		expect(remaining()).toEqual([ `https://huggingface.co/${other}` ])
	})
})
