import { persistentAtom } from '@nanostores/persistent'

import { defaultModelId } from './ranking'

export const selectedModelId = persistentAtom<string>('selectedModel', defaultModelId)

/** Transcription language code, empty to follow the page language */
export const selectedLanguage = persistentAtom<string>('transcriptionLanguage', '')
