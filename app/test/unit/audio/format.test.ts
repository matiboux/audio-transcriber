import { describe, expect, test } from 'vitest'

import { formatDuration, formatSize, recordingFilename } from '~/audio/format'

describe('formatSize', () =>
{
	test('picks a readable unit', () =>
	{
		expect(formatSize(12)).toBe('12 B')
		expect(formatSize(41_000_000)).toBe('41.0 MB')
		expect(formatSize(1_600_000_000)).toBe('1.6 GB')
	})
})

describe('formatDuration', () =>
{
	test('formats minutes and hours', () =>
	{
		expect(formatDuration(5.9)).toBe('00:05')
		expect(formatDuration(3723)).toBe('1:02:03')
	})
})

describe('recordingFilename', () =>
{
	test('uses the extension of the recorded type', () =>
	{
		const date = new Date('2026-01-02T03:04:05.678Z')
		expect(recordingFilename('combined', date, 'audio/webm;codecs=opus'))
			.toBe('2026-01-02_03-04-05_combined_recording.webm')
		expect(recordingFilename('microphone', date, 'audio/mp4'))
			.toBe('2026-01-02_03-04-05_microphone_recording.m4a')
	})
})
