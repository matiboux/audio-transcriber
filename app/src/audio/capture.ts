import { recordingFilename } from './format'

export type SourceType = 'microphone' | 'speakers' | 'both'
export type RecordingKind = 'microphone' | 'speakers' | 'combined' | 'upload'

export interface Recording
{
	kind: RecordingKind
	blob: Blob
	filename: string
}

export type CaptureErrorCode =
	| 'unsupported'
	| 'microphone'
	| 'microphone-missing'
	| 'microphone-busy'
	| 'screen'
	| 'screen-audio'

export class CaptureError extends Error
{
	constructor(public code: CaptureErrorCode, cause?: unknown)
	{
		super(cause instanceof Error ? cause.message : code, { cause })
		this.name = 'CaptureError'
	}
}

export interface CaptureSession
{
	/** Bytes recorded so far, all tracks included */
	size: () => number
	/** Current input level, from 0 to 1 */
	level: () => number
	/** The device being recorded, and whether it has stayed silent so far */
	microphone: () => { label: string, silent: boolean } | null
	/** Stops recording, releases the devices and returns the recordings */
	stop: () => Promise<Recording[]>
}

/** Receives the audio of each track as it is recorded */
export type DataListener = (kind: RecordingKind, chunk: Blob, type: string) => void

const TIMESLICE_MS = 500
/** Even a quiet room is louder than this with a working microphone */
const SILENCE_PEAK = 0.001

function microphoneErrorCode(error: unknown): CaptureErrorCode
{
	const name = error instanceof Error ? error.name : ''
	if (name === 'NotFoundError' || name === 'OverconstrainedError')
	{
		return 'microphone-missing'
	}
	// Permission was given but the system or another app holds the device
	return name === 'NotReadableError' || name === 'AbortError' ? 'microphone-busy' : 'microphone'
}

function stopTracks(streams: MediaStream[])
{
	for (const stream of streams)
	{
		for (const track of stream.getTracks())
		{
			track.stop()
		}
	}
}

/** Falls back to the default device when the chosen one is gone */
async function openMicrophone(deviceId: string)
{
	const { mediaDevices } = navigator
	if (deviceId)
	{
		try
		{
			return await mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } })
		}
		catch (error)
		{
			if (microphoneErrorCode(error) !== 'microphone-missing')
			{
				throw error
			}
		}
	}
	return mediaDevices.getUserMedia({ audio: true })
}

async function openStreams(source: SourceType, deviceId: string)
{
	const streams: Partial<Record<'microphone' | 'speakers', MediaStream>> = {}

	try
	{
		if (source !== 'speakers')
		{
			try
			{
				streams.microphone = await openMicrophone(deviceId)
			}
			catch (error)
			{
				throw new CaptureError(microphoneErrorCode(error), error)
			}
		}

		if (source !== 'microphone')
		{
			try
			{
				// Browsers only share screen audio along with a video track
				streams.speakers = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
			}
			catch (error)
			{
				throw new CaptureError('screen', error)
			}

			if (streams.speakers.getAudioTracks().length === 0)
			{
				throw new CaptureError('screen-audio')
			}
		}
	}
	catch (error)
	{
		// Do not leave a device open when another one failed
		stopTracks(Object.values(streams))
		throw error
	}

	return streams
}

export async function startCapture(
	source: SourceType,
	keepIndividual: boolean,
	onSourceEnded: () => void,
	microphoneId = '',
	onData: DataListener = () => {},
): Promise<CaptureSession>
{
	if (!globalThis.navigator?.mediaDevices || !globalThis.MediaRecorder)
	{
		throw new CaptureError('unsupported')
	}

	const streams = await openStreams(source, microphoneId)
	try
	{
		return await record(streams, source, keepIndividual, onSourceEnded, onData)
	}
	catch (error)
	{
		stopTracks(Object.values(streams))
		throw error
	}
}

async function record(
	streams: Awaited<ReturnType<typeof openStreams>>,
	source: SourceType,
	keepIndividual: boolean,
	onSourceEnded: () => void,
	onData: DataListener,
): Promise<CaptureSession>
{
	const audioContext = new AudioContext()
	const analyser = audioContext.createAnalyser()
	analyser.fftSize = 512
	const mix = audioContext.createMediaStreamDestination()
	// May start paused when the permission prompt delayed it past the click.
	// Not awaited: it never resolves if the browser refuses.
	audioContext.resume().catch(error => console.warn(error))

	// Watched on its own, screen audio would hide a silent microphone
	const track = streams.microphone?.getAudioTracks()[0]
	const microphoneAnalyser = audioContext.createAnalyser()
	const microphoneSamples = new Float32Array(microphoneAnalyser.fftSize)
	let heard = false
	if (streams.microphone)
	{
		audioContext.createMediaStreamSource(streams.microphone).connect(microphoneAnalyser)
	}

	const targets: { kind: RecordingKind, stream: MediaStream }[] = []
	for (const [ kind, stream ] of Object.entries(streams))
	{
		const node = audioContext.createMediaStreamSource(stream)
		node.connect(analyser)
		node.connect(mix)

		if (source !== 'both' || keepIndividual)
		{
			targets.push({ kind: kind as RecordingKind, stream: new MediaStream(stream.getAudioTracks()) })
		}

		// Fired when the user ends the screen share from the browser UI
		for (const track of stream.getTracks())
		{
			track.addEventListener('ended', onSourceEnded, { once: true })
		}
	}
	if (source === 'both')
	{
		targets.push({ kind: 'combined', stream: mix.stream })
	}

	let size = 0
	const recorders = targets.map(({ kind, stream }) =>
		{
			const recorder = new MediaRecorder(stream)
			const chunks: Blob[] = []
			recorder.ondataavailable = event =>
			{
				chunks.push(event.data)
				size += event.data.size
				onData(kind, event.data, recorder.mimeType || 'audio/webm')
			}
			const stopped = new Promise<void>(resolve => recorder.addEventListener('stop', () => resolve()))
			recorder.start(TIMESLICE_MS)
			return { kind, recorder, chunks, stopped }
		})

	const samples = new Uint8Array(analyser.fftSize)
	let result: Promise<Recording[]> | null = null

	async function finish()
	{
		const date = new Date()
		for (const { recorder } of recorders)
		{
			if (recorder.state !== 'inactive')
			{
				recorder.stop()
			}
		}
		// The last chunk is only delivered before the `stop` event
		await Promise.all(recorders.map(({ stopped }) => stopped))
		stopTracks(Object.values(streams))
		await audioContext.close()

		return recorders.map(({ kind, recorder, chunks }) =>
			{
				const type = recorder.mimeType || 'audio/webm'
				return { kind, blob: new Blob(chunks, { type }), filename: recordingFilename(kind, date, type) }
			})
	}

	return {
		size: () => size,
		level: () =>
		{
			analyser.getByteTimeDomainData(samples)
			let sum = 0
			for (const sample of samples)
			{
				sum += ((sample - 128) / 128) ** 2
			}
			return Math.min(1, Math.sqrt(sum / samples.length) * 3)
		},
		microphone: () =>
		{
			if (!track)
			{
				return null
			}
			if (!heard)
			{
				microphoneAnalyser.getFloatTimeDomainData(microphoneSamples)
				heard = microphoneSamples.some(sample => Math.abs(sample) > SILENCE_PEAK)
			}
			// A paused context only reads zeros, which proves nothing
			const silent = !heard && (track.muted || audioContext.state === 'running')
			return { label: track.label, silent }
		},
		stop: () => result ??= finish(),
	}
}
