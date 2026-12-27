import { describe, expect, test, vi } from 'vitest'

import { CancelledError, createEngine } from '~/engine/engine'
import type { EngineRequest, EngineResponse } from '~/engine/protocol'
import { getSpeechModel } from '~/models/ranking'

const tiny = getSpeechModel('whisper-tiny')
const base = getSpeechModel('whisper-base')

function setup(reply: (request: EngineRequest) => EngineResponse[] = () => [ { type: 'ready' } ])
{
	const workers: { terminated: boolean }[] = []
	const engine = createEngine(() =>
		{
			const worker = {
				terminated: false,
				onmessage: null as any,
				onerror: null as any,
				terminate() { this.terminated = true },
				postMessage(request: EngineRequest)
				{
					queueMicrotask(() =>
						{
							for (const data of reply(request))
							{
								if (!this.terminated)
								{
									this.onmessage({ data })
								}
							}
						})
				},
			}
			workers.push(worker)
			return worker
		})
	const alive = () => workers.filter(worker => !worker.terminated).length
	return { engine, workers, alive }
}

describe('engine', () =>
{
	test('does not start a worker before being asked', () =>
	{
		expect(setup().workers).toHaveLength(0)
	})

	test('keeps a single model loaded', async () =>
	{
		const { engine, workers, alive } = setup()

		await engine.load(tiny, [ 'wasm' ])
		await engine.load(tiny, [ 'wasm' ])
		expect(workers).toHaveLength(1)

		await engine.load(base, [ 'wasm' ])
		expect(workers).toHaveLength(2)
		expect(alive()).toBe(1)
		expect(engine.state.get()).toMatchObject({ status: 'ready', modelId: base.id })
	})

	test('cancels a load replaced by another one', async () =>
	{
		const { engine, alive } = setup()

		const first = engine.load(tiny, [ 'webgpu', 'wasm' ])
		const second = engine.load(base, [ 'wasm' ])

		await expect(first).rejects.toBeInstanceOf(CancelledError)
		await second
		expect(alive()).toBe(1)
	})

	test('falls back to the next backend', async () =>
	{
		const { engine, alive } = setup(request =>
			request.type === 'load' && request.backend === 'webgpu'
				? [ { type: 'error', message: 'no adapter' } ]
				: [ { type: 'ready' } ],
		)

		await engine.load(tiny, [ 'webgpu', 'wasm' ])
		expect(engine.state.get().backend).toBe('wasm')
		expect(alive()).toBe(1)
	})

	test('frees the worker when loading fails', async () =>
	{
		const { engine, alive } = setup(() => [ { type: 'error', message: 'out of memory' } ])

		await expect(engine.load(tiny, [ 'wasm' ])).rejects.toThrow('out of memory')
		expect(alive()).toBe(0)
		expect(engine.state.get().status).toBe('idle')
	})

	test('reports partial and final text', async () =>
	{
		const { engine } = setup(request => request.type === 'load'
			? [ { type: 'ready' } ]
			: [ { type: 'partial', text: 'hello', done: 1, total: 2, progress: 0.5 }, { type: 'done', text: 'hello world' } ],
		)
		const onProgress = vi.fn()

		await engine.load(tiny, [ 'wasm' ])
		await expect(engine.transcribe(new Float32Array(1), 'en', onProgress)).resolves.toBe('hello world')
		expect(onProgress).toHaveBeenCalledOnce()
		expect(engine.state.get().status).toBe('ready')
	})

	test('keeps the model when a transcription is cancelled', async () =>
	{
		const { engine, alive } = setup(request =>
			request.type === 'load'
				? [ { type: 'ready' } ]
				: request.type === 'cancel' ? [ { type: 'cancelled' } ] : [],
		)

		await engine.load(tiny, [ 'wasm' ])
		const transcription = engine.transcribe(new Float32Array(1), 'en', () => {})
		engine.cancelTranscription()

		await expect(transcription).rejects.toBeInstanceOf(CancelledError)
		expect(alive()).toBe(1)
		expect(engine.state.get()).toMatchObject({ status: 'ready', modelId: tiny.id })
	})
})
