<script lang="ts">
import { onMount } from 'svelte'

import ConfirmDialog from './ConfirmDialog.svelte'
import CreditsDialog from './CreditsDialog.svelte'
import DownloadButton from './DownloadButton.svelte'
import InfoTooltip from './InfoTooltip.svelte'
import ModelCard from './ModelCard.svelte'
import { i18nFactory } from '~/i18n'
import { formatSize } from '~/audio/format'
import { downloader } from '~/engine/download'
import type { DownloadState } from '~/engine/download'
import { engine } from '~/engine/engine'
import type { EngineState } from '~/engine/engine'
import { activeJob } from '~/engine/job'
import { deleteModelFiles } from '~/models/cache'
import { capabilities, capabilityIds, commonLanguages, modelFamilies, speechModels } from '~/models/catalog'
import { assessModel } from '~/models/compatibility'
import type { DeviceInfo } from '~/models/compatibility'
import { refreshDevice } from '~/models/device'
import { UNUSED_DAYS_BEFORE_DELETION } from '~/models/expiry'
import { countFilters, filterModels, memoryRanges, noFilters } from '~/models/filters'
import type { MemoryRange, ModelFilters } from '~/models/filters'
import { getWeights, groupModels, sortModels } from '~/models/ranking'
import type { SortKey } from '~/models/ranking'
import { searchItems } from '~/models/search'
import { groupDownloaded, modelFilters, modelSort } from '~/models/selection'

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
const languageNames = $derived(new Intl.DisplayNames([ locale ?? 'en' ], { type: 'language' }))

const ranges = Object.keys(memoryRanges) as MemoryRange[]
const tagClass = 'btn btn-secondary rounded-full px-3 py-1 text-sm aria-pressed:border-blue-600 aria-pressed:bg-blue-50 aria-pressed:text-blue-800'

let query = $state('')
let filters = $state.raw<ModelFilters>(noFilters)
let filtersOpen = $state(false)
let sortKey = $state<SortKey>('score')
let grouped = $state(true)
let job = $state<string | null>(null)
let engineState = $state.raw<EngineState>(engine.state.get())
let download = $state.raw<DownloadState | null>(null)
let dialog: HTMLDialogElement
let searchInput: HTMLInputElement
let confirmation: ConfirmDialog
let creditsDialog: CreditsDialog

onMount(() =>
{
	const unsubscribers = [
		modelFilters.subscribe(value => filters = value),
		modelSort.subscribe(value => sortKey = value),
		groupDownloaded.subscribe(value => grouped = value),
		activeJob.subscribe(value => job = value),
		engine.state.subscribe(value => engineState = value),
		downloader.state.subscribe(value => download = value),
	]
	return () =>
	{
		for (const unsubscribe of unsubscribers)
		{
			unsubscribe()
		}
	}
})

// Matches what the cards show, in the page language
const filterCount = $derived(countFilters(filters, cachedIds))

const sorts: { key: SortKey, label: string }[] = [
	{ key: 'score', label: 'Score' },
	{ key: 'speed', label: 'Speed' },
	{ key: 'accuracy', label: 'Accuracy' },
	{ key: 'size', label: 'Download size' },
	{ key: 'memory', label: 'RAM' },
]

// Of the backend this device would use
const weightsHere = (model: typeof speechModels[number]) =>
	getWeights(model, device ? assessModel(model, device).backends[0] : undefined)
const matches = $derived(searchItems(filterModels(speechModels, filters, cachedIds, model => weightsHere(model).memoryGB), query, model => [
	model.name,
	model.languages === 'english' ? _('English only') : _('Multilingual'),
	_(model.description),
	cachedIds.includes(model.id) ? _('Downloaded') : '',
	...capabilityIds.filter(id => capabilities[id].has(model)).map(id => _(capabilities[id].label)),
].join(' ')))
// Sorts by the download shown on the cards, which depends on the device
const sorted = $derived(sortModels(matches, sortKey, model => weightsHere(model).downloadMB, model => weightsHere(model).memoryGB))
const results = $derived(grouped ? groupModels(sorted, selectedId, cachedIds) : sorted)

export function open()
{
	query = ''
	filtersOpen = false
	dialog.showModal()
	searchInput.focus()
}

function toggle<T>(values: readonly T[], value: T): T[]
{
	return values.includes(value)
		? values.filter(other => other !== value)
		: [ ...values, value ]
}

function remove(model: typeof speechModels[number], downloadMB: number)
{
	confirmation.ask(
		_('Delete {0}? Using it again will download {1}.', model.name, formatSize(downloadMB * 1e6)),
		async () =>
		{
			if (engine.state.get().modelId === model.id)
			{
				engine.unload()
			}
			await deleteModelFiles(model)
			await refreshDevice()
		},
		model.name,
	)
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
		<div class="flex flex-col gap-1">
			<div class="flex items-center justify-between gap-4">
				<h2 id="model-picker-title" class="text-xl font-bold">{_('Choose a model')}</h2>
				<div class="flex gap-2">
					<button type="button" class="btn btn-secondary" aria-haspopup="dialog" title={_('Credits')} onclick={() => creditsDialog.open()}>
						<span class="icon icon-[mdi--copyright]"></span>
						<span class="sr-only sm:not-sr-only">{_('Credits')}</span>
					</button>
					<button type="button" class="btn btn-secondary" onclick={() => dialog.close()}>
						{_('Close')}
					</button>
				</div>
			</div>
			{#if device?.usedStorageMB != null && device.freeStorageMB !== null}
				<p class="relative flex items-center gap-1 text-xs text-gray-600">
					<span class="icon icon-[mdi--harddisk]"></span>
					{_('Storage: {0} used, {1} free', formatSize(device.usedStorageMB * 1e6), formatSize(device.freeStorageMB * 1e6))}
					<InfoTooltip text={`${_('The browser sets this limit, which can be lower than the free space on the disk.')} ${_('Downloads unused for {0} days are deleted.', UNUSED_DAYS_BEFORE_DELETION)}`} />
				</p>
			{/if}
		</div>

		<div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
			<input
				type="search"
				class="w-full rounded-lg sm:w-auto sm:min-w-48 sm:flex-1 border border-gray-300 px-3 py-1.5"
				placeholder={_('Search models')}
				aria-label={_('Search models')}
				bind:this={searchInput}
				bind:value={query}
			/>

			<div class="flex gap-1">
				<button
					type="button"
					class="btn btn-secondary text-sm"
					aria-expanded={filtersOpen}
					aria-controls="model-filters"
					onclick={() => filtersOpen = !filtersOpen}
				>
					<span class="icon icon-[mdi--filter-variant]"></span>
					{filterCount > 0 ? _('Filters ({0})', filterCount) : _('Filters')}
					<span class={['icon', filtersOpen ? 'icon-[mdi--chevron-up]' : 'icon-[mdi--chevron-down]']}></span>
				</button>
				<button
					type="button"
					class="btn btn-secondary px-2.5 text-sm"
					aria-label={_('Clear filters')}
					title={_('Clear filters')}
					disabled={filterCount === 0}
					onclick={() => modelFilters.set(noFilters)}
				>
					<span class="icon icon-[mdi--filter-remove-outline] text-base"></span>
				</button>
			</div>

			<div class="relative flex items-center gap-2 text-sm text-gray-700">
				<label class="flex items-center gap-2">
					{_('Sort by')}
					<select class="rounded-lg border border-gray-300 bg-white px-2 py-1" value={sortKey} onchange={event => modelSort.set(event.currentTarget.value as SortKey)}>
						{#each sorts as sort (sort.key)}
							<option value={sort.key}>{_(sort.label)}</option>
						{/each}
					</select>
				</label>
				<InfoTooltip text={_('The score combines accuracy (50%), speed (25%), download size and RAM (12.5% each).')} />
			</div>

			<label class="flex items-center gap-2 text-sm text-gray-700" title={_('Selected and downloaded first')}>
				<input
					type="checkbox"
					class="h-4 w-4 accent-blue-600"
					checked={grouped}
					onchange={event => groupDownloaded.set(event.currentTarget.checked)}
				/>
				{_('Downloaded first')}
			</label>
		</div>

		<div id="model-filters" class={['flex-col gap-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700', filtersOpen ? 'flex' : 'hidden']}>
			{#if cachedIds.length > 0}
				<div class="flex flex-wrap items-center gap-2">
					<button
						type="button"
						class={tagClass}
						aria-pressed={filters.downloadedOnly}
						onclick={() => modelFilters.set({ ...filters, downloadedOnly: !filters.downloadedOnly })}
					>
						<span class="icon icon-[mdi--check-circle]"></span>
						{_('Downloaded only')}
					</button>
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-2" role="group" aria-label={_('Model family')}>
				<span class="font-semibold">{_('Model family')}</span>
				{#each modelFamilies as family (family)}
					<button
						type="button"
						class={tagClass}
						aria-pressed={filters.families.includes(family)}
						onclick={() => modelFilters.set({ ...filters, families: toggle(filters.families, family) })}
					>
						{family}
					</button>
				{/each}
			</div>

			<div class="flex flex-wrap items-center gap-2" role="group" aria-label={_('Capabilities')}>
				<span class="font-semibold">{_('Capabilities')}</span>
				{#each capabilityIds as id (id)}
					<button
						type="button"
						class={tagClass}
						aria-pressed={filters.capabilities.includes(id)}
						onclick={() => modelFilters.set({ ...filters, capabilities: toggle(filters.capabilities, id) })}
					>
						<span class={['icon', capabilities[id].icon]}></span>
						{_(capabilities[id].label)}
					</button>
				{/each}
			</div>

			<div class="flex flex-wrap items-center gap-2" role="group" aria-label={_('RAM')}>
				<span class="font-semibold">{_('RAM')}</span>
				{#each ranges as range (range)}
					<button
						type="button"
						class={tagClass}
						aria-pressed={filters.memory.includes(range)}
						onclick={() => modelFilters.set({ ...filters, memory: toggle(filters.memory, range) })}
					>
						{memoryRanges[range].label}
					</button>
				{/each}
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<label class="flex items-center gap-2">
					<span class="font-semibold">{_('Language')}</span>
					<select
						class="rounded-lg border border-gray-300 bg-white px-2 py-1"
						value={filters.language}
						onchange={event => modelFilters.set({ ...filters, language: event.currentTarget.value })}
					>
						<option value="">{_('Any language')}</option>
						{#each commonLanguages as code (code)}
							<option value={code}>{languageNames.of(code)}</option>
						{/each}
					</select>
				</label>
			</div>
		</div>

		<p class={['text-center text-sm text-gray-600', results.length > 0 && 'sr-only']} role="status">
			{results.length > 0 ? _('Models found: {0}', results.length) : _('No model matches your search.')}
		</p>

		{#if download?.error}
			<p class="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{_('The download failed: {0}', download.error)}</p>
		{/if}

		<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each results as model (model.id)}
				{@const selected = model.id === selectedId}
				{@const cached = cachedIds.includes(model.id)}
				{@const loadedOn = engineState.modelId === model.id
					&& (engineState.status === 'ready' || engineState.status === 'transcribing')
						? engineState.backend
						: null}
				{@const compatibility = device ? assessModel(model, device, cached) : undefined}
				<li>
					<ModelCard {model} {locale} {selected} {cached} {loadedOn} {compatibility}>
						{#snippet actions()}
							<div class="flex gap-2">
								<button
									type="button"
									class={['btn flex-1', selected ? 'btn-secondary' : 'btn-primary']}
									aria-pressed={selected}
									disabled={compatibility?.status === 'unsupported'}
									onclick={() => select(model.id)}
								>
									{selected ? _('Selected') : _('Use this model')}
								</button>
								{#if cached}
									<button
										type="button"
										class="btn btn-secondary px-2.5 text-red-700"
										aria-label={_('Delete download')}
										title={_('Delete download')}
										disabled={job !== null && selected}
										onclick={() => remove(model, getWeights(model, compatibility?.backends[0]).downloadMB)}
									>
										<span class="icon icon-[mdi--delete-outline] text-lg"></span>
									</button>
								{:else}
									<DownloadButton {locale} {model} backends={compatibility?.backends ?? []} />
								{/if}
							</div>
						{/snippet}
					</ModelCard>
				</li>
			{/each}
		</ul>
	</div>
</dialog>

<CreditsDialog bind:this={creditsDialog} {locale} />

<ConfirmDialog bind:this={confirmation} {locale} confirmLabel={_('Delete')} />
