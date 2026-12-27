import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { startCapture } from '~/audio/capture'

function fakeTrack()
{
	return { stop: vi.fn(), addEventListener: vi.fn() }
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

class FakeAudioContext
{
	createAnalyser() { return { fftSize: 0, getByteTimeDomainData: vi.fn() } }
	createMediaStreamDestination() { return { stream: new FakeStream() } }
	createMediaStreamSource() { return node() }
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

	test('rejects a screen share without audio', async () =>
	{
		const screen = new FakeStream([], [ fakeTrack() ])
		getDisplayMedia.mockResolvedValue(screen)

		await expect(startCapture('speakers', false, () => {})).rejects.toMatchObject({ code: 'screen-audio' })
		expect(screen.getTracks()[0]!.stop).toHaveBeenCalled()
	})
})
