import { afterEach, describe, expect, test, vi } from 'vitest'

import { cacheModelFiles, deleteModelFiles, deleteOldRevisions, deleteUnusedWeights, hasModelFiles, isModelCached, weightFiles } from '~/models/cache'
import type { SpeechModel } from '~/models/catalog'
import { getSpeechModel } from '~/models/ranking'

/** Any model, rather than the union of the catalog entries */
const speechModel = (id: string): SpeechModel => getSpeechModel(id)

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
	const model = speechModel('parakeet-ctc-0.6b')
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
		const tiny = speechModel('whisper-tiny')
		const other = `${tiny.repo}_timestamped/resolve/main/config.json`
		const remaining = stubCache([ `${tiny.repo}/resolve/main/config.json`, other ])

		expect(await hasModelFiles(tiny)).toBe(true)
		await deleteModelFiles(tiny)

		expect(await hasModelFiles(tiny)).toBe(false)
		expect(remaining()).toEqual([ `https://huggingface.co/${other}` ])
	})
})

describe('models sharing a repository', () =>
{
	const english = speechModel('tinyasr-en-ru-uk')
	const french = speechModel('tinyasr-fr-de')
	const path = (file: string) => `${french.repo}/resolve/${french.revision}/${file}`
	const shared = [ path('models/silero_vad.onnx.gz'), path('models/tinypar.tpar.gz') ]
	const packs = [ path('models/en-ru-uk.tzf.gz'), path('models/fr-de.tzf.gz') ]

	test('are told apart by their own files', async () =>
	{
		stubCache([ packs[1]!, ...shared ])

		expect(await isModelCached(french)).toBe(true)
		expect(await hasModelFiles(french)).toBe(true)
		expect(await isModelCached(english)).toBe(false)
		expect(await hasModelFiles(english)).toBe(false)
	})

	test('keep the shared files until the last one is deleted', async () =>
	{
		const remaining = stubCache([ ...packs, ...shared ])

		await deleteModelFiles(french)
		expect(await isModelCached(english)).toBe(true)
		expect(await hasModelFiles(french)).toBe(false)

		await deleteModelFiles(english)
		expect(remaining()).toEqual([])
	})
})

describe('deleteOldRevisions', () =>
{
	test('removes the other revisions of that repository only', async () =>
	{
		const { repo, revision } = speechModel('tinyasr-fr-de')
		const current = `${repo}/resolve/${revision}/models/fr-de.tzf.gz`
		const other = `${repo}-other/resolve/old/models/fr-de.tzf.gz`
		const remaining = stubCache([ current, `${repo}/resolve/old/models/fr-de.tzf.gz`, other ])

		await deleteOldRevisions(repo, revision!)

		expect(remaining()).toEqual([ `https://huggingface.co/${current}`, `https://huggingface.co/${other}` ])
	})
})

describe('weight files', () =>
{
	const cohere = speechModel('cohere-transcribe-2-nano')

	test('are named after the precision asked for, the encoder included', () =>
	{
		expect(weightFiles(cohere.backends.webgpu!)).toContain('onnx/encoder_model_q4.onnx')
		expect(weightFiles(cohere.backends.webgpu!)).not.toContain('onnx/encoder_model.onnx')
	})

	test('that no backend uses are deleted, the rest kept', async () =>
	{
		const files = `${cohere.repo}/resolve/main`
		const remaining = stubCache([
			`${files}/config.json`,
			`${files}/onnx/encoder_model_q4.onnx`,
			`${files}/onnx/encoder_model.onnx`,
			`${files}/onnx/encoder_model.onnx_data`,
		])

		await deleteUnusedWeights(cohere)

		expect(remaining()).toEqual([
			`https://huggingface.co/${files}/config.json`,
			`https://huggingface.co/${files}/onnx/encoder_model_q4.onnx`,
		])
	})
})

describe('cacheModelFiles', () =>
{
	test('writes the chunks in large blocks, losing none', async () =>
	{
		const chunks = [ 3e6, 3e6, 1 ].map((length, index) => new Uint8Array(length).fill(index + 1))
		const written: Uint8Array[] = []
		vi.stubGlobal('caches', { open: async () => ({
			match: async () => undefined,
			put: async (_: string, response: Response) =>
			{
				const reader = response.body!.getReader()
				for (let read = await reader.read(); !read.done; read = await reader.read())
				{
					written.push(read.value)
				}
			},
		}) })
		vi.stubGlobal('fetch', async () => new Response(new ReadableStream({
			start(controller)
			{
				for (const chunk of chunks)
				{
					controller.enqueue(chunk)
				}
				controller.close()
			},
		})))
		let counted = 0

		await expect(cacheModelFiles('org/model', [ 'onnx/model.onnx' ], bytes => counted += bytes)).resolves.toBe(1)

		expect(written.map(block => block.byteLength)).toEqual([ 6e6, 1 ])
		expect([ written[0]![0], written[0]!.at(-1), written[1]![0] ]).toEqual([ 1, 2, 3 ])
		expect(counted).toBe(6e6 + 1)
	})
})
