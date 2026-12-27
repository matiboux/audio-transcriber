import { persistentAtom } from '@nanostores/persistent'

/** Set once a screen share returned audio, proof that this browser can do it */
export const screenAudioConfirmed = persistentAtom<boolean>('screenAudioConfirmed', false, {
	encode: String,
	decode: stored => stored === 'true',
})

export type ScreenAudioSupport =
	| 'available'
	/** The browser cannot share the screen at all */
	| 'no-screen-sharing'
	/** Known to share the screen without its audio, may change with an update */
	| 'unlikely'

/**
 * Browsers only tell whether screen audio is shared once the user has shared,
 * so the known exceptions are filtered until proven otherwise.
 */
export function getScreenAudioSupport(
	nav: { userAgent: string, mediaDevices?: { getDisplayMedia?: unknown } | undefined },
	confirmed: boolean,
): ScreenAudioSupport
{
	if (!nav.mediaDevices?.getDisplayMedia)
	{
		return 'no-screen-sharing'
	}

	return !confirmed && isFirefox(nav.userAgent) ? 'unlikely' : 'available'
}

export function isFirefox(userAgent: string): boolean
{
	return /Firefox\//.test(userAgent)
}
