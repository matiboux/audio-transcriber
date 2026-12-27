import { formatDuration } from './format'

export interface Word
{
	text: string
	/** Start and end, in seconds */
	timestamp: [number, number]
}

/** A silence this long starts a new line */
const PAUSE_SECONDS = 1
const MAX_WORDS = 30
// Chinese and Japanese are written without spaces
const NO_SPACE = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/

/** Groups timed words into lines, each starting with its time */
export function formatTimestamps(words: readonly Word[]): string
{
	const lines: string[] = []
	let line = ''
	let count = 0
	let previousEnd = 0

	for (const { text, timestamp: [ start, end ] } of words)
	{
		const word = text.trim()
		if (!word)
		{
			continue
		}

		const newLine = !line
			|| start - previousEnd >= PAUSE_SECONDS
			|| count >= MAX_WORDS
			|| /[.!?…。！？]$/.test(line)
		if (newLine)
		{
			if (line)
			{
				lines.push(line)
			}
			line = `[${formatDuration(start)}] ${word}`
			count = 0
		}
		else
		{
			line += NO_SPACE.test(word) && NO_SPACE.test(line.at(-1)!) ? word : ` ${word}`
		}
		count++
		previousEnd = end
	}
	if (line)
	{
		lines.push(line)
	}

	return lines.join('\n')
}
