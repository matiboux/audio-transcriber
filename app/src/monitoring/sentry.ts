// Reports errors and performance to our GlitchTip, which speaks the protocol of Sentry
import * as Sentry from '@sentry/browser'
import { APP_ENV, GITHUB_SHA } from 'astro:env/client'

Sentry.init({
	dsn: 'https://e5eb574230644f91a29dc891a2f8b842@glitchtip.matiboux.com/7',
	// Only the deployed site reports, not development nor tests
	enabled: import.meta.env.PROD && APP_ENV === 'prod',
	release: GITHUB_SHA,

	tracesSampleRate: 0.5,
	// GlitchTip reads whole transactions, not the spans sent one by one by default
	traceLifecycle: 'static',

	// Nothing that identifies the visitor, not even the IP address
	dataCollection: {
		userInfo: false,
		cookies: false,
		httpHeaders: false,
		httpBodies: [],
		urlQueryParams: false,
		stackFrameVariables: false,
	},

	integrations: defaults => [
		// GlitchTip does not support sessions
		...defaults.filter(({ name }) => ![ 'BrowserSession', 'Breadcrumbs', 'Console' ].includes(name)),
		// The page could show file names, and the console holds our logs
		Sentry.breadcrumbsIntegration({ dom: false }),
		// Without it, there is nothing to sample
		Sentry.browserTracingIntegration(),
		// The app catches its errors and logs them, including those of its workers
		Sentry.captureConsoleIntegration({ levels: [ 'error' ] }),
	],
})
