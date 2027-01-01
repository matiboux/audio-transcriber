// Registers the service worker, see public/sw.js
import { GITHUB_SHA, VERSION_TAG } from 'astro:env/client'

// Not in development, where stored files would hide changes
if (import.meta.env.PROD && 'serviceWorker' in navigator)
{
	const base = import.meta.env.BASE_URL.replace(/\/$/, '')
	const version = GITHUB_SHA || VERSION_TAG || 'dev'
	navigator.serviceWorker.register(`${base}/sw.js?v=${encodeURIComponent(version)}`, { scope: `${base}/` })
		// The app works without it
		.catch(error => console.warn(error))
}
