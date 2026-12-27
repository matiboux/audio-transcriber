import { deleteModelFiles, deleteUnusedWeights, hasModelFiles } from './cache'
import { speechModels } from './catalog'
import { modelLastUsed } from './selection'

export const UNUSED_DAYS_BEFORE_DELETION = 14

const DAY_MS = 24 * 60 * 60 * 1000

export function markModelUsed(id: string, now = Date.now())
{
	modelLastUsed.set({ ...modelLastUsed.get(), [id]: now })
}

/**
 * Deletes the downloads left unused for too long. A download without a known
 * date starts its delay now, so it is never deleted by surprise.
 */
export async function deleteUnusedModels(keptId: string | null = null, now = Date.now())
{
	for (const model of speechModels)
	{
		if (!await hasModelFiles(model))
		{
			continue
		}
		await deleteUnusedWeights(model)
		if (model.id === keptId)
		{
			continue
		}

		const lastUsed = modelLastUsed.get()[model.id]
		if (lastUsed === undefined)
		{
			markModelUsed(model.id, now)
		}
		else if (now - lastUsed > UNUSED_DAYS_BEFORE_DELETION * DAY_MS)
		{
			await deleteModelFiles(model)
		}
	}
}
