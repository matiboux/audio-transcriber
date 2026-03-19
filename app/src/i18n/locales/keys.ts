import type { DefaultLocale } from '~/i18n/types.d.ts'

export const localeKeys = [
	'Welcome!',
	// Index
	'Online audio transcription tool for recordings and meetings.',
] as const satisfies DefaultLocale

export type DefaultLocaleConst = typeof localeKeys
