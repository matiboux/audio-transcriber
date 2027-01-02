import { describe, expect, test } from 'vitest'

import { trackGpuMemory } from '~/debug/usage'

describe('trackGpuMemory', () =>
{
	test('counts the buffers alive and their peak', () =>
	{
		class GPUBuffer { destroy() {} }
		class GPUDevice { createBuffer(_: { size: number }) { return new GPUBuffer() } }
		const usage = trackGpuMemory({ GPUDevice, GPUBuffer })!
		const device = new GPUDevice()

		const first = device.createBuffer({ size: 100 })
		device.createBuffer({ size: 50 })
		first.destroy()
		first.destroy()
		device.createBuffer({ size: 20 })

		expect(usage()).toEqual({ bytes: 70, peakBytes: 150 })
	})

	test('does nothing without WebGPU', () =>
	{
		expect(trackGpuMemory({})).toBeNull()
	})
})
