<script lang="ts">
import InfoTooltip from './InfoTooltip.svelte'
import ModelCard from './ModelCard.svelte'
import { i18nFactory } from '~/i18n'
import { modelFamilies, speechModels } from '~/models/catalog'
import { assessModel } from '~/models/compatibility'
import type { DeviceInfo } from '~/models/compatibility'
import { getWeights, sortModels } from '~/models/ranking'
import type { SortKey } from '~/models/ranking'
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
let sortKey = $state<SortKey>('score')
let dialog: HTMLDialogElement
let searchInput: HTMLInputElement

// Matches what the cards show, in the page language
const inFamilies = $derived(
	speechModels.filter(model => families.length === 0 || families.includes(model.family)),
)
const sorts: { key: SortKey, label: string }[] = [
	{ key: 'score', label: 'Score' },
	{ key: 'speed', label: 'Speed' },
	{ key: 'accuracy', label: 'Accuracy' },
	{ key: 'size', label: 'Download size' },
	{ key: 'memory', label: 'RAM' },
]

const matches = $derived(searchItems(inFamilies, query, model => [
	model.name,
	model.languages === 'english' ? _('English only') : _('Multilingual'),
	_(model.description),
	cachedIds.includes(model.id) ? _('Downloaded') : '',
].join(' ')))
// Sorts by the download shown on the cards, which depends on the device
const results = $derived(sortModels(matches, sortKey, model =>
	getWeights(model, device ? assessModel(model, device).backends[0] : undefined).downloadMB,
))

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

		<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
			<input
				type="search"
				class="w-full rounded-lg sm:w-auto sm:flex-1 border border-gray-300 px-3 py-1.5"
				placeholder={_('Search models')}
				aria-label={_('Search models')}
				bind:this={searchInput}
				bind:value={query}
			/>

			<div class="relative flex items-center gap-2 text-sm text-gray-700">
				<label class="flex items-center gap-2">
					{_('Sort by')}
					<select class="rounded-lg border border-gray-300 bg-white px-2 py-1" bind:value={sortKey}>
						{#each sorts as sort (sort.key)}
							<option value={sort.key}>{_(sort.label)}</option>
						{/each}
					</select>
				</label>
				<InfoTooltip text={_('The score combines accuracy (50%), speed (25%), download size and RAM (12.5% each).')} />
			</div>
		</div>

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
