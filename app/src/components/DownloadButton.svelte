<script lang="ts">
import { onMount } from 'svelte'

import TaskTime from './TaskTime.svelte'

import { downloader } from '~/engine/download'
import type { DownloadState } from '~/engine/download'
import { i18nFactory } from '~/i18n'
import type { Backend, SpeechModel } from '~/models/catalog'

interface Props
{
	locale?: string | undefined
	model: SpeechModel
	/** Best first, none when the model cannot run here */
	backends: Backend[]
	/** Names the action beside the icon, which is otherwise alone */
	withText?: boolean
	primary?: boolean
}

let { locale, model, backends, withText = false, primary = false }: Props = $props()

const _ = $derived(i18nFactory(locale))

let download = $state.raw<DownloadState | null>(null)

onMount(() => downloader.state.subscribe(value => download = value))

const own = $derived(download?.modelId === model.id ? download : null)
const running = $derived(own !== null && own.error === null)
const busy = $derived(download !== null && download.error === null)
const percent = $derived(Math.round((own?.progress ?? 0) * 100))
const label = $derived(running ? _('Cancel download ({0}%)', percent) : _('Download model'))

function toggle()
{
	if (running)
	{
		downloader.cancel()
	}
	else
	{
		downloader.start(model, backends[0]!)
	}
}
</script>

<button
	type="button"
	class={['btn', primary ? 'btn-primary' : 'btn-secondary', !withText && 'px-2.5']}
	aria-label={label}
	title={label}
	disabled={backends.length === 0 || (busy && !running)}
	onclick={toggle}
>
	{#if running}
		<span class="icon icon-[mdi--close] text-lg"></span>
		<!-- A button with text comes with a progress bar -->
		{#if withText}
			{_('Cancel')}
		{:else}
			<span class="flex items-center gap-2 text-xs tabular-nums">
				{percent}%
				<TaskTime {locale} progress={own!.progress} elapsed={false} />
			</span>
		{/if}
	{:else}
		<span class="icon icon-[mdi--download] text-lg"></span>
		{#if withText}
			{_('Download')}
		{/if}
	{/if}
</button>
