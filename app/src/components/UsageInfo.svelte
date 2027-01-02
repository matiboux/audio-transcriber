<script lang="ts">
// For whoever measures the models, so not translated
import { onMount } from 'svelte'

import { engine } from '~/engine/engine'
import type { EngineUsage } from '~/engine/engine'

let usage = $state.raw<EngineUsage | null>(null)
let open = $state(false)
let pageBytes = $state<number | null>(null)
let pagePeakBytes = $state(0)
let pageAt = $state(0)
let now = $state(0)
// When what is measured last changed, older answers are about something else
let since = 0
let copied = $state(false)

const measure = (performance as Performance & {
	measureUserAgentSpecificMemory?: () => Promise<{ bytes: number }>
}).measureUserAgentSpecificMemory?.bind(performance)
const canMeasure = !!measure && globalThis.crossOriginIsolated

const size = (bytes: number) => `${(bytes / 2 ** 30).toFixed(2)} GB`

const report = $derived.by(() =>
{
	const page = !canMeasure
		? 'unavailable (needs Chrome or Edge, and an isolated page)'
		: pageBytes === null
			? 'waiting for the browser, up to a minute…'
			: `${size(pageBytes)}, highest seen ${size(pagePeakBytes)}, read ${Math.max(0, Math.round((now - pageAt) / 1000))} s ago`
	const run = usage?.transcription
	return [
		`Model: ${usage ? `${usage.modelId} on ${usage.backend}` : 'none loaded yet'}`,
		`Load: ${usage?.loadSeconds ? `${usage.loadSeconds.toFixed(1)} s` : '-'}`,
		`Transcription: ${run
			? `${run.audioSeconds.toFixed(1)} s of audio in ${run.seconds.toFixed(1)} s, ${(run.audioSeconds / run.seconds).toFixed(1)}× real time`
				+ (run.tokensPerSecond ? `, ${run.tokensPerSecond.toFixed(1)} tokens/s` : '')
			: '-'}`,
		`GPU buffers: ${usage?.gpu ? `${size(usage.gpu.bytes)}, peak since load ${size(usage.gpu.peakBytes)}` : '-'}`,
		`Page memory (without GPU): ${page}`,
		`Device: ${navigator.hardwareConcurrency} threads, ${navigator.userAgent}`,
	].join('\n')
})

// The browser answers when it collects garbage, which can take a while
onMount(() =>
{
	const unsubscribe = engine.usage.subscribe(value =>
		{
			// Memory read before a load or a transcription says nothing about it
			const loading = value?.loadSeconds === null && usage?.loadSeconds !== null
			const starting = value?.transcription === null && !!usage?.transcription
			if (value?.modelId !== usage?.modelId || loading || starting)
			{
				since = performance.now()
				pageBytes = null
				pagePeakBytes = 0
			}
			usage = value
		})
	let stopped = false
	async function sample()
	{
		while (canMeasure && !stopped)
		{
			try
			{
				const asked = performance.now()
				const { bytes } = await measure!()
				if (asked >= since)
				{
					pageBytes = bytes
					pageAt = performance.now()
					pagePeakBytes = Math.max(pagePeakBytes, bytes)
				}
			}
			catch (error)
			{
				console.warn('[transcriber] Memory cannot be measured:', error)
				return
			}
			await new Promise(resolve => setTimeout(resolve, 1000))
		}
	}
	sample()
	const clock = setInterval(() => now = performance.now(), 1000)

	return () =>
	{
		stopped = true
		clearInterval(clock)
		unsubscribe()
	}
})

async function copy()
{
	await navigator.clipboard.writeText(report)
	copied = true
	setTimeout(() => copied = false, 2000)
}
</script>

<div class="flex flex-col items-start gap-2 text-sm">
	<button type="button" class="btn btn-secondary" aria-expanded={open} onclick={() => open = !open}>
		<span class="icon icon-[mdi--memory]"></span>
		Usage info
	</button>
	{#if open}
		<div class="flex w-full flex-col items-start gap-2 rounded-xl border border-gray-200 bg-white p-3">
			<pre class="w-full text-xs whitespace-pre-wrap">{report}</pre>
			<button type="button" class="btn btn-secondary" onclick={copy}>{copied ? 'Copied' : 'Copy report'}</button>
		</div>
	{/if}
</div>
