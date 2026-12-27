import { atom } from 'nanostores'

import { isModelCached } from './cache'
import { speechModels } from './catalog'
import { detectDevice } from './compatibility'
import type { DeviceInfo } from './compatibility'

/** `null` until detected */
export const device = atom<DeviceInfo | null>(null)
export const cachedModelIds = atom<string[]>([])

export async function refreshDevice()
{
	const cached = await Promise.all(speechModels.map(model => isModelCached(model).catch(() => false)))
	cachedModelIds.set(speechModels.filter((_, index) => cached[index]).map(({ id }) => id))
	const detected = await detectDevice()
	device.set(detected)
	return detected
}
