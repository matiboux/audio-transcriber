import type { Cue } from './timestamps'

export type SubtitleFormat = 'srt' | 'vtt'

/** As `00:01:02,345`, SRT separating milliseconds with a comma */
function time(seconds: number, separator: ',' | '.'): string
{
	const total = Math.max(0, Math.round(seconds * 1000))
	const pad = (value: number, length = 2) => String(value).padStart(length, '0')
	return `${pad(Math.floor(total / 3_600_000))}:${pad(Math.floor(total / 60_000) % 60)}`
		+ `:${pad(Math.floor(total / 1000) % 60)}${separator}${pad(total % 1000, 3)}`
}

export function formatSubtitles(cues: readonly Cue[], format: SubtitleFormat): string
{
	const separator = format === 'srt' ? ',' : '.'
	const blocks = cues.map(({ start, end, text }, index) =>
		{
			const timing = `${time(start, separator)} --> ${time(end, separator)}`
			// WebVTT reads `<` and `&` as markup
			const line = format === 'srt' ? text : text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
			return `${format === 'srt' ? `${index + 1}\n` : ''}${timing}\n${line}\n`
		})

	return (format === 'vtt' ? 'WEBVTT\n\n' : '') + blocks.join('\n')
}
