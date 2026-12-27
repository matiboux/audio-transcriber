import { afterEach, describe, expect, test, vi } from 'vitest'

import { createDownloader } from '~/engine/download'
import type { DownloadResponse } from '~/engine/protocol'
import { cacheModelFiles } from '~/models/cache'
import { getSpeechModel } from '~/models/ranking'

const tiny = getSpeechModel('whisper-tiny')

function setup()
{
	const worker = {
		onmessage: null as any,
		onerror: null as any,
		postMessage: vi.fn(),
		terminate: vi.fn(),
	}
	const onDone = vi.fn()
	const downloader = createDownloader(() => worker, onDone)
	const reply = (data: DownloadResponse) => worker.onmessage({ data })
	return { downloader, worker, onDone, reply }
}

afterEach(() => vi.unstubAllGlobals())

describe('downloader', () =>
{
	test('reports the progress then the end of a download', () =>
	{
		const { downloader, worker, onDone, reply } = setup()

		downloader.start(tiny, 'wasm')
		reply({ type: 'progress', loaded: 20.5e6 })
		expect(downloader.state.get()).toMatchObject({ modelId: tiny.id, progress: 0.5 })

		reply({ type: 'done' })
		expect(downloader.state.get()).toBeNull()
		expect(worker.terminate).toHaveBeenCalled()
		expect(onDone).toHaveBeenCalled()
	})

	test('keeps the error and accepts another try', () =>
	{
		const { downloader, worker, reply } = setup()

		downloader.start(tiny, 'wasm')
		reply({ type: 'error', message: 'offline' })
		expect(downloader.state.get()).toMatchObject({ error: 'offline' })

		downloader.start(tiny, 'wasm')
		expect(worker.postMessage).toHaveBeenCalledTimes(2)
	})

	test('stops the worker when cancelled', () =>
	{
		const { downloader, worker } = setup()

		downloader.start(tiny, 'wasm')
		downloader.cancel()
		expect(worker.terminate).toHaveBeenCalled()
		expect(downloader.state.get()).toBeNull()
	})
})

describe('cacheModelFiles', () =>
{
	test('stores the missing files and skips absent optional ones', async () =>
	{
		const stored: string[] = []
		vi.stubGlobal('caches', { open: async () => ({
			match: async (url: string) => url.endsWith('/main/config.json') ? {} : undefined,
			put: async (url: string, response: Response) =>
			{
				await response.arrayBuffer()
				stored.push(url)
			},
		}) })
		vi.stubGlobal('fetch', async (url: string) =>
			url.endsWith('generation_config.json')
				? new Response(null, { status: 404 })
				: new Response('abc'),
		)
		let bytes = 0

		await cacheModelFiles('a/b', [ 'config.json', 'generation_config.json', 'onnx/model.onnx' ], count => bytes += count)

		expect(stored).toEqual([ 'https://huggingface.co/a/b/resolve/main/onnx/model.onnx' ])
		expect(bytes).toBe(3)
		await expect(cacheModelFiles('a/b', [ 'onnx/generation_config.json' ], () => {})).rejects.toThrow('404')
	})
})
