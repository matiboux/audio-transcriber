<script lang="ts">
import TaskTime from './TaskTime.svelte'

import { i18nFactory } from '~/i18n'

interface Props
{
	locale?: string | undefined
	/** From 0 to 1 */
	progress: number
	/** What is in progress, loading the model when not set */
	title?: string | undefined
	/** Position among the steps to go through, such as `1/2` */
	step?: string | undefined
	/** Change it when what follows goes at another speed */
	stage?: string | undefined
	/** Whether to guess the time left */
	timed?: boolean
	/** What is left cannot be measured, the bar then only shows that it goes on */
	preparing?: boolean
	/** `performance.now()` the time elapsed counts from, when not from being shown */
	since?: number | undefined
}

let { locale, progress, title, step, stage, timed = true, since, preparing = false }: Props = $props()

const _ = $derived(i18nFactory(locale))
const percent = $derived(Math.round(progress * 100))
const name = $derived(preparing ? _('Preparing model…') : title ?? _('Loading model…'))
const label = $derived(step ? `${name} (${step})` : name)
</script>

<div class="flex flex-col gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
	<p class="flex flex-wrap items-center justify-between gap-2">
		<span class="flex items-center gap-2">
			<span class="icon icon-[mdi--loading] animate-spin"></span>
			{label}
		</span>
		<span class="ml-auto flex items-center gap-2">
			<TaskTime {locale} {progress} {stage} {since} estimate={timed && !preparing} />
			{#if !preparing}
				<span class="font-semibold tabular-nums">{percent}%</span>
			{/if}
		</span>
	</p>
	<div
		class="h-2 overflow-hidden rounded-full bg-blue-200"
		role="progressbar"
		aria-label={label}
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={preparing ? undefined : percent}
	>
		<div class={['h-full rounded-full bg-blue-600 transition-[width] duration-300', preparing && 'animate-pulse']} style={`width: ${preparing ? 100 : percent}%`}></div>
	</div>
</div>
