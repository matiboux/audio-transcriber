// What the models are doing, for the console. Never any audio, text or file name,
// so that a log can be shared.

/** Set by `?debug` in the page address. Workers do not see it, so they are told. */
export function debugging(): boolean
{
	return new URLSearchParams(globalThis.location?.search ?? '').has('debug')
}

export function logInfo(message: string)
{
	console.info(`[transcriber] ${message}`)
}

/** For what repeats too much to be shown by default */
export function logDebug(message: string)
{
	console.debug(`[transcriber] ${message}`)
}

/** Time since a `performance.now()`, such as `3.2 s` */
export function since(start: number): string
{
	return `${((performance.now() - start) / 1000).toFixed(1)} s`
}
