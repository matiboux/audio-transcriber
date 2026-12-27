import { persistentAtom } from '@nanostores/persistent'
import { atom } from 'nanostores'

/** The same accounts as `.github/FUNDING.yml` */
export const fundingLinks = [
	{ name: 'GitHub Sponsors', url: 'https://github.com/sponsors/matiboux', icon: 'icon-[mdi--github]' },
	{ name: 'Ko-fi', url: 'https://ko-fi.com/matiboux', icon: 'icon-[mdi--coffee]' },
	{ name: 'Liberapay', url: 'https://liberapay.com/Matiboux', icon: 'icon-[mdi--hand-coin]' },
] as const

/** Asked late enough for the app to have proven useful */
export const TRANSCRIPTIONS_BEFORE_ASKING = 5

export const fundingOpen = atom(false)

/** Transcriptions started and not given up */
export const transcriptionCount = persistentAtom<number>('transcriptionCount', 0, {
	encode: String,
	decode: stored => Number.parseInt(stored, 10) || 0,
})

/** Set once the dialog was seen, it then only opens on demand */
export const fundingSeen = persistentAtom<boolean>('fundingSeen', false, {
	encode: String,
	decode: stored => stored === 'true',
})

export function openFunding()
{
	fundingSeen.set(true)
	fundingOpen.set(true)
}

/**
 * Counts a transcription as it starts, and asks for support on the fifth one.
 * Call what is returned if it ends up not being transcribed.
 */
export function countTranscription(): () => void
{
	transcriptionCount.set(transcriptionCount.get() + 1)
	if (!fundingSeen.get() && transcriptionCount.get() >= TRANSCRIPTIONS_BEFORE_ASKING)
	{
		openFunding()
	}

	return () => transcriptionCount.set(Math.max(0, transcriptionCount.get() - 1))
}
