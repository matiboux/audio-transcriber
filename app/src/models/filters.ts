import type { SpeechModel } from './catalog'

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
}

export const noFilters: ModelFilters = { families: [], language: '', memory: [] }

export function supportsLanguage(model: SpeechModel, language: string): boolean
{
	return model.languages === 'english'
		? language === 'en'
		: model.languageCodes?.includes(language) ?? true
}

export function filterModels<T extends SpeechModel>(models: readonly T[], filters: ModelFilters): T[]
{
	const { families, language, memory } = filters

	return models.filter(model =>
		(families.length === 0 || families.includes(model.family))
		&& (!language || supportsLanguage(model, language))
		&& (memory.length === 0 || memory.some(range => memoryRanges[range].includes(model.memoryGB))),
	)
}

export function countFilters({ families, language, memory }: ModelFilters): number
{
	return families.length + (language ? 1 : 0) + memory.length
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
	}
}
