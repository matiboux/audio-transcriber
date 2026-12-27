import { afterEach, describe, expect, test, vi } from 'vitest'

import { isModelCached } from '~/models/cache'
import { getSpeechModel } from '~/models/ranking'

function stubCache(files: string[])
{
	const keys = files.map(file => ({ url: `https://huggingface.co/${file}` }))
	vi.stubGlobal('caches', { open: async () => ({ keys: async () => keys }) })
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
