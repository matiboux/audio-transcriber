import type { Backend, Weights } from '~/models/catalog'

export type EngineRequest =
	| { type: 'load', repo: string, backend: Backend, dtype: Weights['dtype'] }
	| { type: 'transcribe', audio: Float32Array, language: string | null }

export type EngineResponse =
	| { type: 'progress', loaded: number, total: number }
	| { type: 'ready' }
	| { type: 'partial', text: string, done: number, total: number }
	| { type: 'done', text: string }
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
