import { formatDuration } from './format'

export interface Word
{
	text: string
	/** Start and end, in seconds */
	timestamp: [number, number]
}

/** A line of text and when it is said, in seconds */
export interface Cue
{
	start: number
	end: number
	text: string
}

/** A silence this long starts a new line */
const PAUSE_SECONDS = 1
const MAX_WORDS = 30
// Chinese and Japanese are written without spaces
const NO_SPACE = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/

/** Groups timed words into lines, each with the time it spans */
export function groupWords(words: readonly Word[]): Cue[]
{
	const cues: Cue[] = []
	let cue: Cue | null = null
	let count = 0

	for (const { text, timestamp: [ start, end ] } of words)
	{
		const word = text.trim()
		if (!word)
		{
			continue
		}

		if (
			!cue
			|| start - cue.end >= PAUSE_SECONDS
			|| count >= MAX_WORDS
			|| /[.!?…。！？]$/.test(cue.text)
		)
		{
			cue = { start, end, text: word }
			cues.push(cue)
			count = 0
		}
		else
		{
			cue.text += NO_SPACE.test(word) && NO_SPACE.test(cue.text.at(-1)!) ? word : ` ${word}`
			cue.end = end
		}
		count++
	}

	return cues
}

/** One line for each cue, starting with its time */
export function formatCues(cues: readonly Cue[]): string
{
	return cues.map(cue => `[${formatDuration(cue.start)}] ${cue.text}`).join('\n')
}
