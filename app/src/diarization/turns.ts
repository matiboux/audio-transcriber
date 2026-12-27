export interface Turn
{
	/** In seconds */
	start: number
	end: number
	/** From 0, in order of first appearance */
	speaker: number
}

/** Shorter turns are not worth transcribing on their own */
const MIN_SECONDS = 0.8
/** A speaker resuming after a longer silence starts a new turn */
const MAX_GAP_SECONDS = 2
/** Kept around a turn, so that its first and last words are not clipped */
const PADDING_SECONDS = 0.2

function join(turns: readonly Turn[]): Turn[]
{
	const joined: Turn[] = []
	for (const turn of turns)
	{
		const last = joined.at(-1)
		if (last && last.speaker === turn.speaker && turn.start - last.end <= MAX_GAP_SECONDS)
		{
			last.end = turn.end
		}
		else
		{
			joined.push({ ...turn })
		}
	}
	return joined
}

/** Turns speech intervals, in order, into the parts to transcribe one by one */
export function buildTurns(intervals: readonly Turn[], duration: number): Turn[]
{
	const turns = join(intervals)

	// Hand short turns over to a neighbour rather than losing their words
	for (let i = 0; i < turns.length && turns.length > 1;)
	{
		const turn = turns[i]!
		const previous = turns[i - 1]
		const next = turns[i + 1]
		if (turn.end - turn.start >= MIN_SECONDS)
		{
			i++
		}
		else if (previous && turn.start - previous.end <= MAX_GAP_SECONDS)
		{
			previous.end = turn.end
			turns.splice(i, 1)
		}
		else if (next && next.start - turn.end <= MAX_GAP_SECONDS)
		{
			next.start = turn.start
			turns.splice(i, 1)
		}
		// Alone in a silence, such as a short answer
		else
		{
			i++
		}
	}

	const merged = join(turns)
	// Number the speakers left, in the order they are first heard
	const order = [ ...new Set(merged.map(turn => turn.speaker)) ]

	return merged.map((turn, index) =>
		{
			const previous = merged[index - 1]
			const next = merged[index + 1]
			return {
				speaker: order.indexOf(turn.speaker),
				start: Math.max(turn.start - PADDING_SECONDS, previous ? (previous.end + turn.start) / 2 : 0),
				end: Math.min(turn.end + PADDING_SECONDS, next ? (turn.end + next.start) / 2 : duration),
			}
		})
}
