// Isolates the page so that models can use several threads, which takes response headers
// GitHub Pages cannot set. Also keeps the app files, to open without a network.
// Model files are not its concern: they are on other sites, and cached by the app.

const PREFIX = 'app-'
// One cache per build, so that the files of older ones do not pile up
const CACHE = PREFIX + (new URL(self.location.href).searchParams.get('v') || 'dev')

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', event => event.waitUntil((async () =>
{
	const names = await caches.keys()
	await Promise.all(names
		.filter(name => name.startsWith(PREFIX) && name !== CACHE)
		.map(name => caches.delete(name)))
	await self.clients.claim()
})()))

function isolate(response)
{
	// A redirection or an opaque response cannot be rebuilt
	if (response.status === 0 || response.status >= 300 && response.status < 400)
	{
		return response
	}
	const headers = new Headers(response.headers)
	headers.set('Cross-Origin-Opener-Policy', 'same-origin')
	// Lets other sites be loaded without their consent, minus cookies
	headers.set('Cross-Origin-Embedder-Policy', 'credentialless')
	return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

async function respond(request)
{
	const cache = await caches.open(CACHE)
	const { pathname } = new URL(request.url)
	// Their names change with their content, so a stored copy is never outdated
	const immutable = pathname.includes('/_astro/') || pathname.includes('/generated/')

	const stored = immutable ? await cache.match(request) : undefined
	if (stored)
	{
		return isolate(stored)
	}

	try
	{
		const response = await fetch(request)
		if (response.status === 200)
		{
			// A full storage must not break the page
			cache.put(request, response.clone()).catch(error => console.warn(error))
		}
		return isolate(response)
	}
	catch (error)
	{
		const offline = await cache.match(request)
		if (offline)
		{
			return isolate(offline)
		}
		throw error
	}
}

self.addEventListener('fetch', event =>
{
	const { request } = event
	if (request.method === 'GET' && new URL(request.url).origin === self.location.origin)
	{
		event.respondWith(respond(request))
	}
})
