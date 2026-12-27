import { persistentAtom } from '@nanostores/persistent'

import { noFilters, parseFilters } from './filters'
import type { ModelFilters } from './filters'
import { defaultModelId } from './ranking'
import type { SortKey } from './ranking'

export const selectedModelId = persistentAtom<string>('selectedModel', defaultModelId)

/** Transcription language code, empty to follow the page language */
export const selectedLanguage = persistentAtom<string>('transcriptionLanguage', '')

export const modelFilters = persistentAtom<ModelFilters>('modelFilters', noFilters, {
	encode: JSON.stringify,
	decode: parseFilters,
})

export const modelSort = persistentAtom<SortKey>('modelSort', 'score')

/** Whether the selected and downloaded models are listed before the others */
export const groupDownloaded = persistentAtom<boolean>('modelGroupDownloaded', true, {
	encode: String,
	decode: stored => stored !== 'false',
})

/** When each model was last used, in milliseconds since the epoch */
export const modelLastUsed = persistentAtom<Record<string, number>>('modelLastUsed', {}, {
	encode: JSON.stringify,
	decode: stored =>
	{
		try
		{
			return JSON.parse(stored) ?? {}
		}
		catch
		{
			return {}
		}
	},
})

export const transcriptMode = persistentAtom<'verbatim' | 'clean'>('transcriptMode', 'verbatim')

export const showTimestamps = persistentAtom<boolean>('transcriptTimestamps', false, {
	encode: String,
	decode: stored => stored === 'true',
})

export const diarization = persistentAtom<boolean>('transcriptDiarization', false, {
	encode: String,
	decode: stored => stored === 'true',
})

/** How many speakers to look for, 0 to guess */
export const speakerCount = persistentAtom<number>('transcriptSpeakers', 0, {
	encode: String,
	decode: stored => Number.parseInt(stored, 10) || 0,
})
