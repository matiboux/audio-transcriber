import { describe, expect, test } from 'vitest'

import { isTooLong } from '~/audio/length'
import type { DeviceInfo } from '~/models/compatibility'

const device = (mobile: boolean, memoryGB: number | null) => ({ mobile, memoryGB }) as DeviceInfo

describe('isTooLong', () =>
{
	test('allows less on phones and small computers', () =>
	{
		expect(isTooLong(7200, device(false, 8))).toBe(false)
		expect(isTooLong(7200, device(false, null))).toBe(false)
		expect(isTooLong(7200, device(true, null))).toBe(true)
		expect(isTooLong(7200, device(false, 4))).toBe(true)
		expect(isTooLong(4 * 3600, null)).toBe(true)
	})
})
