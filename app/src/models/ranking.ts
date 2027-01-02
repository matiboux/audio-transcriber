import { speechModels } from './catalog'
import type { Backend, SpeechModel, Weights } from './catalog'

/** Share of each criterion in the score, adding up to 1 */
const SCORE_WEIGHTS = { accuracy: 0.5, speed: 0.25, size: 0.125, memory: 0.125 }

/** The default model is the best one that needs no more than this */
export const DEFAULT_MEMORY_BUDGET_GB = 2

/** Weights a model uses on a backend, or the ones for the processor when unknown */
export function getWeights(model: SpeechModel, backend?: Backend): Weights
{
	return model.backends[backend ?? 'wasm'] ?? model.backends.webgpu!
}

const smallestDownload = (model: SpeechModel) =>
	Math.min(...Object.values(model.backends).map(({ downloadMB }) => downloadMB))

/** What a model may need, whichever backend runs it */
export const largestMemory = (model: SpeechModel) =>
	Math.max(...Object.values(model.backends).map(({ memoryGB }) => memoryGB))

const downloads = speechModels.map(smallestDownload)
const memories = speechModels.map(largestMemory)

/** 1 for the smallest value of the catalog, 0 for the largest, on a logarithmic scale */
function lightness(value: number, values: number[])
{
	const min = Math.min(...values)
	const range = Math.log(Math.max(...values) / min)
	return range === 0 ? 1 : 1 - Math.log(value / min) / range
}

/** Overall score out of 100, independent from the device */
export function scoreModel(model: SpeechModel): number
{
	return Math.round(100 * (
		SCORE_WEIGHTS.accuracy * (model.accuracy - 1) / 4
		+ SCORE_WEIGHTS.speed * (model.speed - 1) / 4
		+ SCORE_WEIGHTS.size * lightness(smallestDownload(model), downloads)
		+ SCORE_WEIGHTS.memory * lightness(largestMemory(model), memories)
	))
}

export type SortKey = 'score' | 'speed' | 'accuracy' | 'size' | 'memory'

/** Best first: highest ratings, or lightest. Ties go to the best score. */
export function sortModels<T extends SpeechModel>(
	models: readonly T[],
	key: SortKey,
	getDownloadMB: (model: T) => number = smallestDownload,
	getMemoryGB: (model: T) => number = largestMemory,
): T[]
{
	const rank: Record<SortKey, (model: T) => number> = {
		score: model => -scoreModel(model),
		speed: model => -model.speed,
		accuracy: model => -model.accuracy,
		size: getDownloadMB,
		memory: getMemoryGB,
	}

	return [ ...models ].sort((a, b) =>
		// A stored sort key may not exist anymore
		(rank[key] ?? rank.score)(a) - (rank[key] ?? rank.score)(b) || scoreModel(b) - scoreModel(a),
	)
}

/** Moves the selected model first, then the downloaded ones, otherwise keeping the order */
export function groupModels<T extends SpeechModel>(
	models: readonly T[],
	selectedId: string,
	downloadedIds: readonly string[],
): T[]
{
	const group = ({ id }: T) => id === selectedId ? 0 : downloadedIds.includes(id) ? 1 : 2

	return [ ...models ].sort((a, b) => group(a) - group(b))
}

// Models for English or a few languages are left out, the app is used in several
export const defaultModelId = sortModels(
	speechModels.filter((model: SpeechModel) => model.languages === 'multilingual' && !model.languageCodes && largestMemory(model) <= DEFAULT_MEMORY_BUDGET_GB),
	'score',
)[0]!.id

export function getSpeechModel(id: string): typeof speechModels[number]
{
	return speechModels.find(model => model.id === id)
		?? speechModels.find(model => model.id === defaultModelId)!
}
