import type { DefaultLocale } from '~/i18n/types.d.ts'

export const localeKeys = [
	'Welcome!',
	// Index
	'Online audio transcription tool for recordings and meetings.',
	// Model catalog
	'Fastest option, for quick drafts and modest devices.',
	'Good balance for most devices.',
	'Noticeably more accurate, needs a recent computer.',
	'Most accurate, for powerful computers with a graphics card.',
	'Small and quick, English speech only.',
] as const satisfies DefaultLocale

export type DefaultLocaleConst = typeof localeKeys
