// What a model costs on this device, shown with `?benchmark` in the page address.
// Apart from `?debug`, whose verbose logs would slow down what is timed.

/** Bytes of the buffers a worker holds on the GPU */
export interface GpuUsage
{
	bytes: number
	peakBytes: number
}

export function benchmarking(): boolean
{
	return new URLSearchParams(globalThis.location?.search ?? '').has('benchmark')
}

/**
 * Counts the buffers created on the GPU from now on, as browsers do not tell
 * how much graphics memory a page uses. Returns `null` without WebGPU.
 */
export function trackGpuMemory(scope: any = globalThis): (() => GpuUsage) | null
{
	const device = scope.GPUDevice?.prototype
	const buffer = scope.GPUBuffer?.prototype
	if (!device || !buffer)
	{
		return null
	}

	const alive = new WeakMap<object, number>()
	let bytes = 0
	let peakBytes = 0

	const { createBuffer } = device
	device.createBuffer = function (this: unknown, descriptor: { size: number })
	{
		const created = createBuffer.call(this, descriptor)
		alive.set(created, descriptor.size)
		bytes += descriptor.size
		peakBytes = Math.max(peakBytes, bytes)
		return created
	}

	const { destroy } = buffer
	buffer.destroy = function (this: object)
	{
		bytes -= alive.get(this) ?? 0
		// Destroying twice is allowed
		alive.delete(this)
		return destroy.call(this)
	}

	return () => ({ bytes, peakBytes })
}
