<script lang="ts">
import ModelCard from './ModelCard.svelte'
import { i18nFactory } from '~/i18n'
import { modelFamilies, speechModels } from '~/models/catalog'
import { assessModel } from '~/models/compatibility'
import type { DeviceInfo } from '~/models/compatibility'
import { searchItems } from '~/models/search'

interface Props
{
	locale?: string | undefined
	selectedId: string
	device: DeviceInfo | null
	cachedIds: string[]
	onSelect: (id: string) => void
}

let { locale, selectedId, device, cachedIds, onSelect }: Props = $props()

const _ = $derived(i18nFactory(locale))

let query = $state('')
// No selected family means all of them
let families = $state<string[]>([])
let dialog: HTMLDialogElement
let searchInput: HTMLInputElement

// Matches what the cards show, in the page language
const inFamilies = $derived(
	speechModels.filter(model => families.length === 0 || families.includes(model.family)),
)
const results = $derived(searchItems(inFamilies, query, model => [
	model.name,
	model.languages === 'english' ? _('English only') : _('Multilingual'),
	_(model.description),
	cachedIds.includes(model.id) ? _('Downloaded') : '',
].join(' ')))

export function open()
{
	query = ''
	families = []
	dialog.showModal()
	searchInput.focus()
}

function toggleFamily(family: string)
{
	families = families.includes(family)
		? families.filter(other => other !== family)
		: [ ...families, family ]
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
	class="m-auto h-[min(42rem,90vh)] w-[min(72rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-gray-900/50"
	aria-labelledby="model-picker-title"
	onclick={event => event.target === dialog && dialog.close()}
>
	<div class="flex flex-col gap-4 p-4 sm:p-6">
		<div class="flex items-center justify-between gap-4">
			<h2 id="model-picker-title" class="text-xl font-bold">{_('Choose a model')}</h2>
			<button type="button" class="btn btn-secondary" onclick={() => dialog.close()}>
				{_('Close')}
			</button>
		</div>

		<input
			type="search"
			class="w-full rounded-lg border border-gray-300 px-3 py-1.5"
			placeholder={_('Search models')}
			aria-label={_('Search models')}
			bind:this={searchInput}
			bind:value={query}
		/>

		<div class="flex flex-wrap gap-2" role="group" aria-label={_('Model family')}>
			{#each modelFamilies as family (family)}
				<button
					type="button"
					class="btn btn-secondary rounded-full px-3 py-1 text-sm aria-pressed:border-blue-600 aria-pressed:bg-blue-50 aria-pressed:text-blue-800"
					aria-pressed={families.includes(family)}
					onclick={() => toggleFamily(family)}
				>
					{family}
				</button>
			{/each}
		</div>

		<p class={['text-center text-sm text-gray-600', results.length > 0 && 'sr-only']} role="status">
			{results.length > 0 ? _('Models found: {0}', results.length) : _('No model matches your search.')}
		</p>

		<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each results as model (model.id)}
				{@const selected = model.id === selectedId}
				{@const cached = cachedIds.includes(model.id)}
				{@const compatibility = device ? assessModel(model, device, cached) : undefined}
				<li>
					<ModelCard {model} {locale} {selected} {cached} {compatibility}>
						{#snippet actions()}
							<button
								type="button"
								class={['btn', selected ? 'btn-secondary' : 'btn-primary']}
								aria-pressed={selected}
								disabled={compatibility?.status === 'unsupported'}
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
