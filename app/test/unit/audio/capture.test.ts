import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { startCapture } from '~/audio/capture'

function fakeTrack()
{
	return { stop: vi.fn(), addEventListener: vi.fn(), label: 'Built-in mic', muted: false }
}

class FakeStream
{
	constructor(public audio = [ fakeTrack() ], public video: ReturnType<typeof fakeTrack>[] = []) {}
	getTracks() { return [ ...this.audio, ...this.video ] }
	getAudioTracks() { return this.audio }
}

class FakeRecorder extends EventTarget
{
	state = 'inactive'
	mimeType = 'audio/webm'
	ondataavailable: ((event: { data: Blob }) => void) | null = null
	start() { this.state = 'recording' }
	stop()
	{
		this.state = 'inactive'
		this.ondataavailable?.({ data: new Blob([ 'abc' ]) })
		this.dispatchEvent(new Event('stop'))
	}
}

const node = () => ({ connect: vi.fn() })

let amplitude = 0

class FakeAudioContext
{
	state = 'running'
	createAnalyser()
	{
		return {
			fftSize: 4,
			getByteTimeDomainData: vi.fn(),
			getFloatTimeDomainData: (samples: Float32Array) => samples.fill(amplitude),
		}
	}
	createMediaStreamDestination() { return { stream: new FakeStream() } }
	createMediaStreamSource() { return node() }
	async resume() {}
	async close() {}
}

const microphone = new FakeStream()
const getDisplayMedia = vi.fn()

beforeEach(() =>
{
	vi.stubGlobal('navigator', {
		mediaDevices: { getUserMedia: async () => microphone, getDisplayMedia },
	})
	vi.stubGlobal('MediaStream', FakeStream)
	vi.stubGlobal('MediaRecorder', FakeRecorder)
	vi.stubGlobal('AudioContext', FakeAudioContext)
})

afterEach(() =>
{
	vi.unstubAllGlobals()
	vi.clearAllMocks()
})

describe('startCapture', () =>
{
	test('returns complete recordings and releases the devices', async () =>
	{
		const screen = new FakeStream([ fakeTrack() ], [ fakeTrack() ])
		getDisplayMedia.mockResolvedValue(screen)

		const session = await startCapture('both', true, () => {})
		const recordings = await session.stop()

		expect(recordings.map(({ kind }) => kind)).toEqual([ 'microphone', 'speakers', 'combined' ])
		expect(recordings.every(({ blob }) => blob.size === 3)).toBe(true)
		for (const track of [ ...microphone.getTracks(), ...screen.getTracks() ])
		{
			expect(track.stop).toHaveBeenCalled()
		}
	})

	test('releases the microphone when screen sharing is refused', async () =>
	{
		getDisplayMedia.mockRejectedValue(new Error('denied'))

		await expect(startCapture('both', false, () => {})).rejects.toMatchObject({ code: 'screen' })
		expect(microphone.getTracks()[0]!.stop).toHaveBeenCalled()
	})

	test('releases the microphone when recording cannot start', async () =>
	{
		vi.stubGlobal('MediaRecorder', class { constructor() { throw new Error('no encoder') } })

		await expect(startCapture('microphone', false, () => {})).rejects.toThrow('no encoder')
		expect(microphone.getTracks()[0]!.stop).toHaveBeenCalled()
	})

	test('tells apart a busy microphone from a refused one', async () =>
	{
		vi.stubGlobal('navigator', {
			mediaDevices: { getUserMedia: async () => { throw new DOMException('', 'NotReadableError') } },
		})

		await expect(startCapture('microphone', false, () => {})).rejects.toMatchObject({ code: 'microphone-busy' })
	})

	test('reports a silent microphone until it picks up sound', async () =>
	{
		amplitude = 0
		const session = await startCapture('microphone', false, () => {})
		expect(session.microphone()).toEqual({ label: 'Built-in mic', silent: true })

		amplitude = 0.2
		expect(session.microphone()!.silent).toBe(false)
		amplitude = 0
		expect(session.microphone()!.silent).toBe(false)
	})

	test('rejects a screen share without audio', async () =>
	{
		const screen = new FakeStream([], [ fakeTrack() ])
		getDisplayMedia.mockResolvedValue(screen)

		await expect(startCapture('speakers', false, () => {})).rejects.toMatchObject({ code: 'screen-audio' })
		expect(screen.getTracks()[0]!.stop).toHaveBeenCalled()
	})
})
