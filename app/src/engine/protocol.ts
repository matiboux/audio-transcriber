import type { Cue } from '~/audio/timestamps'
import type { GpuUsage } from '~/debug/usage'
import type { Backend, Weights } from '~/models/catalog'

export interface SpeakerTurn
{
	/** In seconds */
	start: number
	end: number
	/** Name of the speaker */
	label: string
}

/** Only what the model offers is set */
export interface TranscriptionOptions
{
	/** `clean` removes hesitations and repetitions */
	mode?: 'verbatim' | 'clean'
	/** Time each word, or each phrase */
	timestamps?: 'word' | 'segment'
	/** Transcribe these parts one by one, each on its own line. Takes over `timestamps`. */
	turns?: readonly SpeakerTurn[]
}

export type EngineRequest =
	| { type: 'load', repo: string, revision?: string | undefined, runtime?: 'tinyasr' | undefined, backend: Backend, dtype: Weights['dtype'], files: readonly string[], debug: boolean, benchmark: boolean }
	| { type: 'transcribe', audio: Float32Array, language: string | null, options: TranscriptionOptions }
	/** Stops the transcription in progress, keeping the model */
	| { type: 'cancel' }

export type EngineResponse =
	| { type: 'progress', loaded: number }
	/** The weights are read, what is left of the loading cannot be measured */
	| { type: 'preparing' }
	| { type: 'ready', usage?: GpuUsage }
	/** `done` counts the finished parts, `progress` is the share of the audio they cover */
	| { type: 'partial', text: string, done: number, total: number, progress: number, tokensPerSecond?: number, cues?: Cue[], usage?: GpuUsage }
	| { type: 'done', text: string, usage?: GpuUsage }
	| { type: 'cancelled' }
	| { type: 'error', message: string }

export interface DownloadRequest
{
	repo: string
	backend: Backend
	dtype: Weights['dtype']
	dataFiles: readonly string[]
	/** Set for the models Transformers.js cannot run, their engine is downloaded too */
	runtime?: 'tinyasr' | undefined
	/** Set when the files are not for Transformers.js to list */
	files?: readonly string[] | undefined
	revision?: string | undefined
}

export type DownloadResponse =
	| { type: 'progress', loaded: number }
	| { type: 'done' }
	| { type: 'error', message: string }
