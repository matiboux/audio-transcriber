import { capabilities } from './catalog'
import type { Capability, SpeechModel } from './catalog'
import { largestMemory } from './ranking'

export type MemoryRange = 'light' | 'heavy'

export const memoryRanges: Record<MemoryRange, { label: string, includes: (memoryGB: number) => boolean }> = {
	light: { label: '≤ 2 GB', includes: memoryGB => memoryGB <= 2 },
	heavy: { label: '> 2 GB', includes: memoryGB => memoryGB > 2 },
}

/** An empty filter keeps everything */
export interface ModelFilters
{
	families: readonly string[]
	/** Language code the model must transcribe */
	language: string
	memory: readonly MemoryRange[]
	/** All of them are required */
	capabilities: readonly Capability[]
	/** Ignored while nothing is downloaded, not to empty the list */
	downloadedOnly: boolean
}

export const noFilters: ModelFilters = { families: [], language: '', memory: [], capabilities: [], downloadedOnly: false }

export function supportsLanguage(model: SpeechModel, language: string): boolean
{
	return model.languages === 'english'
		? language === 'en'
		: model.languageCodes?.includes(language) ?? true
}

export function filterModels<T extends SpeechModel>(
	models: readonly T[],
	filters: ModelFilters,
	downloadedIds: readonly string[] = [],
	getMemoryGB: (model: T) => number = largestMemory,
): T[]
{
	const { families, language, memory } = filters
	const downloadedOnly = filters.downloadedOnly && downloadedIds.length > 0

	return models.filter(model =>
		(!downloadedOnly || downloadedIds.includes(model.id))
		&& (families.length === 0 || families.includes(model.family))
		&& (!language || supportsLanguage(model, language))
		&& filters.capabilities.every(capability => capabilities[capability].has(model))
		&& (memory.length === 0 || memory.some(range => memoryRanges[range].includes(getMemoryGB(model)))),
	)
}

export function countFilters(filters: ModelFilters, downloadedIds: readonly string[] = []): number
{
	const { families, language, memory, downloadedOnly } = filters
	return families.length + (language ? 1 : 0) + memory.length + filters.capabilities.length
		+ (downloadedOnly && downloadedIds.length > 0 ? 1 : 0)
}

/** Reads stored filters, ignoring anything missing or no longer valid */
export function parseFilters(stored: string): ModelFilters
{
	let value: Partial<Record<keyof ModelFilters, unknown>>
	try
	{
		value = JSON.parse(stored) ?? {}
	}
	catch
	{
		return noFilters
	}

	const strings = (list: unknown) =>
		Array.isArray(list) ? list.filter(item => typeof item === 'string') : []

	return {
		families: strings(value.families),
		language: typeof value.language === 'string' ? value.language : '',
		memory: strings(value.memory).filter((range): range is MemoryRange => Object.hasOwn(memoryRanges, range)),
		capabilities: strings(value.capabilities).filter((id): id is Capability => Object.hasOwn(capabilities, id)),
		downloadedOnly: value.downloadedOnly === true,
	}
}
