import { describe, expect, test } from 'vitest'

import { getScreenAudioSupport } from '~/audio/support'

const mediaDevices = { getDisplayMedia: () => {} }
const firefox = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0', mediaDevices }
const chrome = { userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36', mediaDevices }

describe('getScreenAudioSupport', () =>
{
	test('filters Firefox until a share returned audio', () =>
	{
		expect(getScreenAudioSupport(firefox, false)).toBe('unlikely')
		expect(getScreenAudioSupport(firefox, true)).toBe('available')
		expect(getScreenAudioSupport(chrome, false)).toBe('available')
	})

	test('detects browsers without screen sharing', () =>
	{
		expect(getScreenAudioSupport({ ...chrome, mediaDevices: {} }, true)).toBe('no-screen-sharing')
	})
})
