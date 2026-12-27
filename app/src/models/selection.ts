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
