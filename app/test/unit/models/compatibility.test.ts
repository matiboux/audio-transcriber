import { describe, expect, test } from 'vitest'

import { i18n } from '~/config'
import { getSpeechModel } from '~/models/ranking'
import { assessModel } from '~/models/compatibility'
import type { DeviceInfo } from '~/models/compatibility'

const desktop: DeviceInfo = { wasm: true, webgpu: true, memoryGB: 8, cores: 8, mobile: false, freeStorageMB: 10_000, usedStorageMB: 0 }
const phone: DeviceInfo = { wasm: true, webgpu: false, memoryGB: 4, cores: 8, mobile: true, freeStorageMB: 100, usedStorageMB: 0 }

const turbo = getSpeechModel('whisper-large-v3-turbo')
const small = getSpeechModel('whisper-small')
const tiny = getSpeechModel('whisper-tiny')

describe('assessModel', () =>
{
	test('prefers WebGPU on a capable computer', () =>
	{
		expect(assessModel(small, desktop)).toEqual({ status: 'ok', backends: [ 'webgpu', 'wasm' ], reasons: [], notes: [] })
	})

	test('rejects WebGPU models without a graphics adapter', () =>
	{
		expect(assessModel(turbo, { ...desktop, webgpu: false }).status).toBe('unsupported')
	})

	test('accepts a small model on a phone', () =>
	{
		expect(assessModel(tiny, phone).status).toBe('ok')
	})

	test('warns about memory and storage', () =>
	{
		const { status, reasons } = assessModel(small, phone)
		expect(status).toBe('warning')
		expect(reasons).toContain('Probably too large for a phone or tablet.')
		expect(reasons).toContain('There may not be enough free space to download it.')
	})

	test('counts the memory of the backend it would use', () =>
	{
		const base = getSpeechModel('whisper-base')
		const slight = { ...desktop, memoryGB: 2 }
		expect(assessModel(base, slight).reasons).toContain('Your device may not have enough memory.')
		expect(assessModel(base, { ...slight, webgpu: false }).reasons).not.toContain('Your device may not have enough memory.')
	})

	test('ignores storage for downloaded models', () =>
	{
		expect(assessModel(small, phone, true).reasons).not.toContain('There may not be enough free space to download it.')
	})

	test('keeps unknown memory as a note, not a warning', () =>
	{
		const { status, reasons, notes } = assessModel(small, { ...desktop, memoryGB: null })
		expect(status).toBe('ok')
		expect(reasons).toEqual([])
		expect(notes).toEqual([ 'Device RAM unknown: compatibility is estimated.' ])
	})

	test('only gives translatable reasons', () =>
	{
		const devices = [ desktop, phone, { ...phone, wasm: false }, { ...phone, memoryGB: null } ]
		for (const device of devices)
		{
			for (const { reasons, notes } of [ assessModel(turbo, device), assessModel(small, device) ])
			{
				for (const key of [ ...reasons, ...notes ])
				{
					expect(Object.keys(i18n.localeKeys.fr)).toContain(key)
				}
			}
		}
	})
})
