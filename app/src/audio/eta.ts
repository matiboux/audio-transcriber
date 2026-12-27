/** Too early to tell before this long */
const MIN_SECONDS = 2

/**
 * Guesses the time left of a task from how fast its progress, from 0 to 1, has moved so far.
 * A progress going back means another task started.
 */
export function createEstimator(now: () => number = () => Date.now())
{
	let first: { progress: number, at: number } | null = null
	let latest = 0
	let end: number | null = null

	function update(progress: number)
	{
		const at = now()
		if (!first || progress < latest)
		{
			first = { progress, at }
			end = null
		}
		else if (progress > latest && at - first.at >= MIN_SECONDS * 1000)
		{
			end = at + (at - first.at) * (1 - progress) / (progress - first.progress)
		}
		latest = progress
	}

	/** In seconds, `null` when it cannot be told */
	function remaining(): number | null
	{
		// What follows the last percent is often not measured, such as preparing a model
		return end === null || latest >= 0.99 ? null : Math.max(0, (end - now()) / 1000)
	}

	return { update, remaining }
}
