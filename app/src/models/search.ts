/** Ignores case and accents */
const normalize = (text: string) =>
	text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Keeps the items whose text contains every word of the query */
export function searchItems<T>(items: readonly T[], query: string, getText: (item: T) => string): T[]
{
	const words = normalize(query).split(/\s+/).filter(Boolean)

	return items.filter(item =>
		{
			const text = normalize(getText(item))
			return words.every(word => text.includes(word))
		})
}
