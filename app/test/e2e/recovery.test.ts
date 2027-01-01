import { test, expect } from '@playwright/test'

test.use({
	launchOptions: { args: [ '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream' ] },
	permissions: [ 'microphone' ],
})

test('recovers a recording interrupted by the page closing', async ({ page, context }) =>
{
	await page.goto('/')
	await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
	await page.locator('label:has(input[value=microphone])').click()
	await page.getByRole('button', { name: 'Start Capture' }).click()
	// Long enough for a first write
	await page.waitForTimeout(6500)
	await page.close()

	const reopened = await context.newPage()
	await reopened.goto('/')
	await reopened.getByRole('button', { name: 'Recover' }).click()
	await expect(reopened.getByRole('heading', { name: 'Last recording' })).toBeVisible()
	await expect(reopened.getByText('Microphone Recording', { exact: true })).toBeVisible()

	await reopened.reload()
	await expect(reopened.getByRole('heading', { name: 'Last recording' })).toBeVisible()
	await expect(reopened.getByRole('button', { name: 'Recover' })).toHaveCount(0)
})
