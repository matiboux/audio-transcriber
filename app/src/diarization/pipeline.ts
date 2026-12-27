import { clusterEmbeddings, cosineDistance } from './cluster'
import { buildTurns } from './turns'
import type { Turn } from './turns'

export interface DiarizationModels
{
	/** Class of each frame of a window, see `LOCAL_SPEAKERS` */
	segment: (window: Float32Array) => Promise<number[]>
	/** Signature of a voice */
	embed: (samples: Float32Array) => Promise<Float32Array>
}

/** Raise when the same recording would now give other turns, to drop the saved ones */
export const DIARIZATION_VERSION = 1

/** Finds speech and speaker changes, about 6 MB */
export const SEGMENTATION_REPO = 'onnx-community/pyannote-segmentation-3.0'
/** Compares voices, about 27 MB */
export const EMBEDDING_REPO = 'onnx-community/wespeaker-voxceleb-resnet34-LM'

/** Approximate download of both models */
export const DIARIZATION_MB = 33

/** The segmentation model works on windows of this length */
const WINDOW_SECONDS = 10
/**
 * A pause this long ends a stretch of speech. Its voice is compared on its own,
 * as the segmentation model sometimes takes two people of a window for one.
 */
const PAUSE_SECONDS = 0.5
/** Less speech than this says too little about a voice */
const MIN_VOICE_SECONDS = 0.5
/** Stretches this long describe a voice well enough to define a speaker */
const RELIABLE_VOICE_SECONDS = 2
/** Speakers heard less than this in total are likely a mistake */
const MIN_SPEAKER_SECONDS = 2.5
/** Speakers of a window talking in each class of the segmentation model */
const LOCAL_SPEAKERS: readonly (readonly number[])[] = [ [], [ 0 ], [ 1 ], [ 2 ], [ 0, 1 ], [ 0, 2 ], [ 1, 2 ] ]

/** Frames where one speaker talks alone, without a long pause */
interface Stretch
{
	window: number
	local: number
	frames: number[]
}

interface Voice
{
	stretch: Stretch
	seconds: number
	embedding: Float32Array
}

function findStretches(classes: readonly number[], window: number, pauseFrames: number): Stretch[]
{
	const stretches: Stretch[] = []
	let last: Stretch | null = null
	classes.forEach((id, frame) =>
		{
			// Silence and overlapping voices do not tell who is talking
			if (id < 1 || id > 3)
			{
				return
			}
			if (!last || last.local !== id - 1 || frame - last.frames.at(-1)! > pauseFrames)
			{
				last = { window, local: id - 1, frames: [] }
				stretches.push(last)
			}
			last.frames.push(frame)
		})
	return stretches
}

/** Average distance between a voice and those of a speaker */
function distanceTo(voice: Voice, others: readonly Voice[]): number
{
	return others.reduce((sum, other) => sum + cosineDistance(voice.embedding, other.embedding), 0) / others.length
}

/** Speaker of each voice */
function groupVoices(voices: readonly Voice[], speakers: number): Map<Voice, number>
{
	const long = voices.filter(voice => voice.seconds >= RELIABLE_VOICE_SECONDS)
	const reliable = long.length >= Math.max(1, speakers) ? long : voices
	const labels = clusterEmbeddings(reliable.map(voice => voice.embedding), speakers)

	let groups = [ ...new Set(labels) ].map(label => reliable.filter((_, i) => labels[i] === label))
	if (!speakers)
	{
		const heard = groups.filter(group => group.reduce((sum, voice) => sum + voice.seconds, 0) >= MIN_SPEAKER_SECONDS)
		groups = heard.length ? heard : groups
	}

	return new Map(voices.map(voice =>
		{
			const own = groups.findIndex(group => group.includes(voice))
			const distances = groups.map(group => distanceTo(voice, group))
			return [ voice, own >= 0 ? own : distances.indexOf(Math.min(...distances)) ]
		}))
}

/**
 * Finds who speaks when. The segmentation model finds the speech and where the speaker changes,
 * then voices are compared to tell who is talking.
 * `speakers` sets how many to find, 0 leaves it to be guessed.
 */
export async function diarize(
	audio: Float32Array,
	sampleRate: number,
	models: DiarizationModels,
	speakers = 0,
	onProgress: (progress: number) => void = () => {},
): Promise<Turn[]>
{
	const size = WINDOW_SECONDS * sampleRate
	const windows: { classes: number[], offset: number, frameSeconds: number, stretches: Stretch[] }[] = []
	const voices: Voice[] = []

	for (let from = 0; from < audio.length; from += size)
	{
		const window = new Float32Array(size)
		window.set(audio.subarray(from, from + size))
		const classes = await models.segment(window)
		const frameSize = size / classes.length
		const frameSeconds = frameSize / sampleRate
		// Leave out the frames of the silence added to the last window
		const heard = classes.slice(0, Math.ceil(Math.min(size, audio.length - from) / frameSize))
		const stretches = findStretches(heard, windows.length, PAUSE_SECONDS / frameSeconds)
		windows.push({ classes: heard, offset: from / sampleRate, frameSeconds, stretches })

		for (const stretch of stretches)
		{
			const seconds = stretch.frames.length * frameSeconds
			if (seconds < MIN_VOICE_SECONDS)
			{
				continue
			}
			const parts = stretch.frames.map(frame =>
				window.subarray(Math.round(frame * frameSize), Math.round((frame + 1) * frameSize)))
			const samples = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0))
			let at = 0
			for (const part of parts)
			{
				samples.set(part, at)
				at += part.length
			}
			voices.push({ stretch, seconds, embedding: await models.embed(samples) })
		}
		onProgress(Math.min(1, (from + size) / audio.length))
	}

	const groups = groupVoices(voices, speakers)
	const speakerOf = new Map([ ...groups ].map(([ voice, group ]) => [ voice.stretch, group ]))

	const intervals: Turn[] = []
	// Also given to the speech too short to be told apart
	let current = groups.values().next().value ?? 0
	for (const { classes, offset, frameSeconds, stretches } of windows)
	{
		const owner = new Map(stretches.flatMap(stretch => stretch.frames.map(frame => [ frame, stretch ] as const)))
		classes.forEach((id, frame) =>
			{
				if (!LOCAL_SPEAKERS[id]?.length)
				{
					return
				}
				// When voices overlap, stay with whoever was already talking
				const stretch = owner.get(frame)
				current = (stretch && speakerOf.get(stretch)) ?? current

				const start = offset + frame * frameSeconds
				const last = intervals.at(-1)
				if (last && last.speaker === current && start - last.end < frameSeconds / 2)
				{
					last.end = start + frameSeconds
				}
				else
				{
					intervals.push({ speaker: current, start, end: start + frameSeconds })
				}
			})
	}

	return buildTurns(intervals, audio.length / sampleRate)
}
