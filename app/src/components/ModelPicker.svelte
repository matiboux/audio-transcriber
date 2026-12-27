<script lang="ts">
import ModelCard from './ModelCard.svelte'
import { i18nFactory } from '~/i18n'
import { speechModels } from '~/models/catalog'

interface Props
{
	locale?: string | undefined
	selectedId: string
	onSelect: (id: string) => void
}

let { locale, selectedId, onSelect }: Props = $props()

const _ = $derived(i18nFactory(locale))

let dialog: HTMLDialogElement

export function open()
{
	dialog.showModal()
}

function select(id: string)
{
	onSelect(id)
	dialog.close()
}
</script>

<!-- The keyboard equivalent of a backdrop click is the native Escape key -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	class="m-auto max-h-[90vh] w-[min(56rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-gray-900/50"
	aria-labelledby="model-picker-title"
	onclick={event => event.target === dialog && dialog.close()}
>
	<div class="space-y-4 p-4 sm:p-6">
		<div class="flex items-center justify-between gap-4">
			<h2 id="model-picker-title" class="text-xl font-bold">{_('Choose a model')}</h2>
			<button type="button" class="btn btn-secondary" onclick={() => dialog.close()}>
				{_('Close')}
			</button>
		</div>

		<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each speechModels as model (model.id)}
				{@const selected = model.id === selectedId}
				<li>
					<ModelCard {model} {locale} {selected}>
						{#snippet actions()}
							<button
								type="button"
								class={['btn', selected ? 'btn-secondary' : 'btn-primary']}
								aria-pressed={selected}
								onclick={() => select(model.id)}
							>
								{selected ? _('Selected') : _('Use this model')}
							</button>
						{/snippet}
					</ModelCard>
				</li>
			{/each}
		</ul>
	</div>
</dialog>
