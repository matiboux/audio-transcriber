import { persistentAtom } from '@nanostores/persistent'

import { defaultModelId } from './catalog'

export const selectedModelId = persistentAtom<string>('selectedModel', defaultModelId)
