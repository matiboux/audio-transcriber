import type { Backend, SpeechModel } from './catalog'

export interface DeviceInfo
{
	wasm: boolean
	webgpu: boolean
	/** `navigator.deviceMemory`, rounded and capped by browsers, missing in some */
	memoryGB: number | null
	cores: number | null
	mobile: boolean
	/** Space the browser still allows this site to store */
	freeStorageMB: number | null
	/** By everything the site stores, mostly models */
	usedStorageMB: number | null
}

export interface Compatibility
{
	status: 'ok' | 'warning' | 'unsupported'
	/** Backends to try, best first */
	backends: Backend[]
	/** Translation keys, why the model may not run well */
	reasons: string[]
	/** Translation keys, caveats about the prediction itself */
	notes: string[]
}

export async function detectDevice(): Promise<DeviceInfo>
{
	const nav = navigator as Navigator & {
		deviceMemory?: number
		userAgentData?: { mobile?: boolean }
		gpu?: { requestAdapter: () => Promise<unknown> }
	}

	// The API can exist while no usable graphics adapter does
	const adapter = await nav.gpu?.requestAdapter().catch(() => null)
	const estimate = await nav.storage?.estimate?.().catch(() => null)

	return {
		wasm: typeof WebAssembly === 'object',
		webgpu: !!adapter,
		memoryGB: nav.deviceMemory ?? null,
		cores: nav.hardwareConcurrency ?? null,
		mobile: nav.userAgentData?.mobile
			?? (/Android|iPhone|iPad|Mobile/.test(nav.userAgent)
				// iPadOS identifies itself as a Mac
				|| (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)),
		freeStorageMB: estimate?.quota === undefined
			? null
			: (estimate.quota - (estimate.usage ?? 0)) / 1e6,
		usedStorageMB: estimate?.usage === undefined ? null : estimate.usage / 1e6,
	}
}

/** Predicts whether a model can run on this device. This is an estimate, not a guarantee. */
export function assessModel(model: SpeechModel, device: DeviceInfo, cached = false): Compatibility
{
	if (!device.wasm)
	{
		return { status: 'unsupported', backends: [], reasons: [ 'This browser cannot run models (WebAssembly is missing).' ], notes: [] }
	}

	const order: Backend[] = device.mobile ? [ 'wasm', 'webgpu' ] : [ 'webgpu', 'wasm' ]
	const backends = order.filter(backend => model.backends[backend] && (backend === 'wasm' || device.webgpu))
	if (backends.length === 0)
	{
		return { status: 'unsupported', backends, reasons: [ 'Needs WebGPU, which this browser or device does not provide.' ], notes: [] }
	}

	const reasons: string[] = []
	const notes: string[] = []
	let status: Compatibility['status'] = 'ok'
	const warn = (reason: string) =>
	{
		status = 'warning'
		reasons.push(reason)
	}

	// Of the backend tried first
	const { memoryGB, downloadMB } = model.backends[backends[0]!]!

	// Browsers cap the reported memory, so only low values are conclusive
	if (device.memoryGB !== null && device.memoryGB < 8 && memoryGB > device.memoryGB / 2)
	{
		warn('Your device may not have enough memory.')
	}
	if (memoryGB >= 5)
	{
		warn('Very large model, needs a powerful computer.')
	}
	if (device.mobile && memoryGB >= 1.5)
	{
		warn('Probably too large for a phone or tablet.')
	}
	if (
		!cached
		&& device.freeStorageMB !== null
		&& device.freeStorageMB < downloadMB * 1.2
	)
	{
		warn('There may not be enough free space to download it.')
	}
	if (backends[0] === 'wasm' && (memoryGB >= 1.5 || (device.cores ?? 4) < 4))
	{
		warn('Will run on the processor, expect it to be slow.')
	}
	if (device.memoryGB === null && memoryGB >= 1.5)
	{
		notes.push('Device RAM unknown: compatibility is estimated.')
	}

	return { status, backends, reasons, notes }
}
