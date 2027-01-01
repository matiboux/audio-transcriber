import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/** A second of silence, as a WAV file */
function silence(): Buffer
{
	const samples = 16_000
	const wav = Buffer.alloc(44 + samples * 2)
	wav.write('RIFF', 0)
	wav.writeUInt32LE(36 + samples * 2, 4)
	wav.write('WAVEfmt ', 8)
	wav.writeUInt32LE(16, 16)
	wav.writeUInt16LE(1, 20) // PCM
	wav.writeUInt16LE(1, 22) // Mono
	wav.writeUInt32LE(16_000, 24)
	wav.writeUInt32LE(32_000, 28)
	wav.writeUInt16LE(2, 32)
	wav.writeUInt16LE(16, 34)
	wav.write('data', 36)
	wav.writeUInt32LE(samples * 2, 40)
	return wav
}

/** Replaces the model workers, so that no model is downloaded */
async function stubEngine(page: Page)
{
	await page.addInitScript(() =>
	{
		window.Worker = class
		{
			onmessage: ((event: { data: unknown }) => void) | null = null
			onerror = null
			postMessage(request: { type: string })
			{
				const send = (data: unknown) => this.onmessage?.({ data })
				setTimeout(() =>
				{
					if (request.type === 'load')
					{
						send({ type: 'ready' })
					}
					else if (request.type === 'transcribe')
					{
						const cues = [ { start: 0, end: 1, text: 'Hello from the stub.' } ]
						send({ type: 'partial', text: '[00:00] Hello from the stub.', done: 1, total: 1, progress: 1, cues })
						send({ type: 'done', text: '[00:00] Hello from the stub.' })
					}
				})
			}
			terminate() {}
		} as unknown as typeof Worker
	})
}

test('transcribes an uploaded file and keeps the result', async ({ page, context }) =>
{
	await context.grantPermissions([ 'clipboard-read', 'clipboard-write' ])
	await stubEngine(page)
	await page.goto('/')
	// The form only reacts once hydrated
	await expect(page.locator('astro-island[ssr]')).toHaveCount(0)

	await page.locator('input[type=file]').setInputFiles({ name: 'meeting.wav', mimeType: 'audio/wav', buffer: silence() })
	await page.getByRole('button', { name: /^Transcribe/ }).click()
	await expect(page.getByText('Hello from the stub.')).toBeVisible()

	await page.getByRole('button', { name: 'Copy', exact: true }).click()
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('[00:00] Hello from the stub.')

	const download = page.waitForEvent('download')
	await page.getByRole('button', { name: 'SRT' }).click()
	expect((await download).suggestedFilename()).toBe('meeting.srt')

	await page.reload()
	await expect(page.getByText('Hello from the stub.')).toBeVisible()
});
