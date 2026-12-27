<script lang="ts">
import { onMount } from 'svelte'

import { fundingLinks, fundingOpen, openFunding } from '~/funding/funding'
import { i18nFactory } from '~/i18n'

let { locale }: { locale?: string | undefined } = $props()

const _ = $derived(i18nFactory(locale))

let dialog: HTMLDialogElement

// Also opened from the app, which is apart from the footer
onMount(() => fundingOpen.subscribe(open =>
{
	if (open && !dialog.open)
	{
		dialog.showModal()
	}
	else if (!open && dialog.open)
	{
		dialog.close()
	}
}))
</script>

<button type="button" class="cursor-pointer text-blue-500 hover:text-blue-700 hover:underline" onclick={openFunding}>
	{_('Support the project')}
</button>{_('!')}

<!-- The keyboard equivalent of a backdrop click is the native Escape key -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	class="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl p-0 text-base shadow-2xl backdrop:bg-gray-900/50"
	aria-labelledby="funding-title"
	onclose={() => fundingOpen.set(false)}
	onclick={event => event.target === dialog && dialog.close()}
>
	<div class="flex flex-col gap-4 p-4 sm:p-6">
		<h2 id="funding-title" class="text-xl font-bold text-gray-900">
			<span class="icon icon-[mdi--heart] icon-align text-red-500"></span>
			{_('Support the project')}
		</h2>
		<p class="text-sm text-gray-700">
			{_('Audio Transcriber is free and runs on your device. If it helps you, consider supporting its development.')}
		</p>
		<ul class="flex flex-col gap-2">
			{#each fundingLinks as link (link.name)}
				<li class="flex">
					<a class="btn btn-secondary flex-1" href={link.url} target="_blank" rel="noopener noreferrer">
						<span class={['icon text-lg', link.icon]}></span>
						{link.name}
					</a>
				</li>
			{/each}
		</ul>
		<!-- Focused first, so that a stray key does not open a link -->
		<!-- svelte-ignore a11y_autofocus -->
		<button type="button" class="btn btn-secondary self-end" autofocus onclick={() => dialog.close()}>
			{_('Close')}
		</button>
	</div>
</dialog>
