import { atom } from 'nanostores'

import { isDiarizationCached, isModelCached } from './cache'
import { speechModels } from './catalog'
import { detectDevice } from './compatibility'
import type { DeviceInfo } from './compatibility'

/** `null` until detected */
export const device = atom<DeviceInfo | null>(null)
export const cachedModelIds = atom<string[]>([])
export const diarizationCached = atom(false)

export async function refreshDevice()
{
	const cached = await Promise.all(speechModels.map(model => isModelCached(model).catch(() => false)))
	cachedModelIds.set(speechModels.filter((_, index) => cached[index]).map(({ id }) => id))
	diarizationCached.set(await isDiarizationCached().catch(() => false))
	const detected = await detectDevice()
	device.set(detected)
	return detected
}
