import { describe, expect, test } from 'vitest'

import { formatSubtitles } from '~/audio/subtitles'

const cues = [
	{ start: 0, end: 2.5, text: 'Hello' },
	{ start: 3661.0005, end: 3662, text: 'A <b> & more' },
]

describe('formatSubtitles', () =>
{
	test('writes numbered SRT cues', () =>
	{
		expect(formatSubtitles(cues, 'srt')).toBe(
			'1\n00:00:00,000 --> 00:00:02,500\nHello\n\n2\n01:01:01,001 --> 01:01:02,000\nA <b> & more\n',
		)
	})

	test('writes WebVTT cues with markup escaped', () =>
	{
		expect(formatSubtitles(cues, 'vtt')).toBe(
			'WEBVTT\n\n00:00:00.000 --> 00:00:02.500\nHello\n\n01:01:01.001 --> 01:01:02.000\nA &lt;b&gt; &amp; more\n',
		)
	})
})
