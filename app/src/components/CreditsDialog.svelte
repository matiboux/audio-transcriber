<script lang="ts">
import { i18nFactory } from '~/i18n'
import { credits } from '~/models/credits'

interface Props
{
	locale?: string | undefined
}

let { locale }: Props = $props()

const _ = $derived(i18nFactory(locale))

let dialog: HTMLDialogElement

export function open()
{
	dialog.showModal()
}
</script>

<!-- The keyboard equivalent of a backdrop click is the native Escape key -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	class="m-auto max-h-[90vh] w-[min(36rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-gray-900/50"
	aria-labelledby="credits-title"
	onclick={event => event.target === dialog && dialog.close()}
>
	<div class="flex flex-col gap-4 p-4 text-sm text-gray-700 sm:p-6 [&_a]:text-blue-700 [&_a]:underline">
		<div class="flex items-center justify-between gap-4">
			<h2 id="credits-title" class="text-xl font-bold text-gray-900">{_('Credits')}</h2>
			<button type="button" class="btn btn-secondary" onclick={() => dialog.close()}>
				{_('Close')}
			</button>
		</div>
		<p>{_('The license and source of each model are on its card.')}</p>
		<ul class="flex list-inside list-disc flex-col gap-2">
			{#each credits as credit (credit.name)}
				<li>
					<a href={credit.source} target="_blank" rel="noopener noreferrer">{credit.name}</a>
					{_('by {0}', credit.author)},
					<a href={credit.license.url} target="_blank" rel="noopener noreferrer">{credit.license.name}</a>:
					{_(credit.role)}
				</li>
			{/each}
		</ul>
	</div>
</dialog>
