import type { Backend, Weights } from '~/models/catalog'

/** For the models with `transcriptOptions` */
export interface TranscriptionOptions
{
	/** `clean` removes hesitations and repetitions */
	mode?: 'verbatim' | 'clean'
	timestamps?: boolean
}

export type EngineRequest =
	| { type: 'load', repo: string, backend: Backend, dtype: Weights['dtype'] }
	| { type: 'transcribe', audio: Float32Array, language: string | null, options: TranscriptionOptions }
	/** Stops the transcription in progress, keeping the model */
	| { type: 'cancel' }

export type EngineResponse =
	| { type: 'progress', loaded: number, total: number }
	| { type: 'ready' }
	| { type: 'partial', text: string, done: number, total: number }
	| { type: 'done', text: string }
	| { type: 'cancelled' }
	| { type: 'error', message: string }

export interface DownloadRequest
{
	repo: string
	backend: Backend
	dtype: Weights['dtype']
	dataFiles: readonly string[]
}

export type DownloadResponse =
	| { type: 'progress', loaded: number }
	| { type: 'done' }
	| { type: 'error', message: string }
