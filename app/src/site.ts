import { GITHUB_REPOSITORY_URL, GITHUB_SHA, VERSION_TAG } from 'astro:env/client'

import type { Props as BaseProps } from '~/layouts/Base.astro'

export interface Site
{
	lang?: BaseProps['lang']
	title?: BaseProps['title']
	description?: BaseProps['description']
	version?: BaseProps['version']
	author?: BaseProps['author']
	keywords?: BaseProps['keywords']
	generator?: BaseProps['generator']
	themeColor?: BaseProps['themeColor']
	viewportScale?: BaseProps['viewportScale']
	favicon?: BaseProps['favicon']
	appleTouchIcon?: BaseProps['appleTouchIcon']
	manifest?: BaseProps['manifest']
	socialTitle?: BaseProps['socialTitle']
	socialDescription?: BaseProps['socialDescription']
	socialImage?: BaseProps['socialImage']
	socialUrl?: BaseProps['socialUrl']
	socialType?: BaseProps['socialType']
	socialTwitterCard?: BaseProps['socialTwitterCard']
}

const base = import.meta.env.BASE_URL.replace(/\/$/, '')

export const site: Site = {
	lang: 'en',
	title: 'Audio Transcriber',
	description: {
		'en': 'Online audio transcription tool for recordings and meetings.',
		'fr': 'Outil de transcription audio en ligne pour les enregistrements et les réunions.',
	},
	version: GITHUB_SHA || VERSION_TAG || 'dev',
	author: 'Matiboux',
	themeColor: '#ffffff',
	viewportScale: 1,
	socialTitle: true,
	socialDescription: true,
	favicon: `${base}/favicon.svg`,
	appleTouchIcon: `${base}/apple-touch-icon.png`,
	manifest: `${base}/manifest.json`,
	// Has to be a full address, which is only known once the site one is set
	socialImage: import.meta.env.SITE ? new URL(`${base}/social.png`, import.meta.env.SITE).href : undefined,
	socialType: 'website',
	socialTwitterCard: 'summary_large_image',
}

export const githubRepositoryUrl: string = (
	GITHUB_REPOSITORY_URL
	|| 'https://github.com/matiboux/audio-transcriber'
)
