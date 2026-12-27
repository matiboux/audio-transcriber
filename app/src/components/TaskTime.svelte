<script lang="ts">
import { onMount } from 'svelte'

import { createEstimator } from '~/audio/eta'
import { formatTimeSpan } from '~/audio/format'
import { i18nFactory } from '~/i18n'

interface Props
{
	locale?: string | undefined
	/** From 0 to 1 */
	progress: number
	/** Change it when what follows goes at another speed */
	stage?: string | undefined
	/** `performance.now()` the time elapsed counts from, when not from being shown */
	since?: number | undefined
	/** Whether to show the time elapsed */
	elapsed?: boolean
	/** Whether to guess the time left */
	estimate?: boolean
}

let { locale, progress, stage, since, elapsed = true, estimate = true }: Props = $props()

const _ = $derived(i18nFactory(locale))

const shownAt = performance.now()
const estimator = $derived.by(() =>
{
	void stage
	return createEstimator()
})
let now = $state(shownAt)
let remaining = $state<number | null>(null)

const spent = $derived(Math.floor((now - (since ?? shownAt)) / 1000))

$effect(() =>
{
	estimator.update(progress)
	remaining = estimator.remaining()
})

// Time goes on between two reports of progress
onMount(() =>
{
	const timer = setInterval(() =>
	{
		now = performance.now()
		remaining = estimator.remaining()
	}, 1000)
	return () => clearInterval(timer)
})
</script>

<span class="inline-flex items-center gap-2 tabular-nums">
	{#if elapsed && spent >= 1}
		<span>
			<span class="icon icon-[mdi--timer-outline] icon-align"></span>
			{formatTimeSpan(spent)}
		</span>
	{/if}
	{#if estimate && remaining !== null && remaining >= 1}
		{#if elapsed && spent >= 1}
			<span aria-hidden="true">·</span>
		{/if}
		<!-- Steps of 5 seconds, so that it does not jitter -->
		<span>{_('~{0} left', formatTimeSpan(Math.ceil(remaining / 5) * 5))}</span>
	{/if}
</span>
