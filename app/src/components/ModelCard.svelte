<script lang="ts">
import type { Snippet } from 'svelte'

import InfoTooltip from './InfoTooltip.svelte'
import ModelRating from './ModelRating.svelte'
import { formatSize } from '~/audio/format'
import { i18nFactory } from '~/i18n'
import { capabilities, capabilityIds } from '~/models/catalog'
import type { Backend, SpeechModel } from '~/models/catalog'
import type { Compatibility } from '~/models/compatibility'
import { getWeights, scoreModel } from '~/models/ranking'

interface Props
{
	model: SpeechModel
	locale?: string | undefined
	selected?: boolean
	/** Single row layout, to show the current model in the page */
	compact?: boolean
	/** Missing while the device is being checked */
	compatibility?: Compatibility | undefined
	/** Whether the weights are already stored by the browser */
	cached?: boolean
	/** Set when the model is in memory, ready to run */
	loadedOn?: Backend | null
	actions?: Snippet
}

let { model, locale, selected = false, compact = false, compatibility, cached = false, loadedOn = null, actions }: Props = $props()

const _ = $derived(i18nFactory(locale))

const weights = $derived(getWeights(model, loadedOn ?? compatibility?.backends[0]))
const features = $derived(capabilityIds.filter(id => capabilities[id].has(model)))
const size = $derived(formatSize(weights.downloadMB * 1e6))
const score = $derived(`${_('Score')}: ${scoreModel(model)}/100`)

const statuses = {
	ok: { label: 'Compatible', icon: 'icon-[mdi--check-circle]', style: 'text-green-700' },
	warning: { label: 'Risky', icon: 'icon-[mdi--alert]', style: 'text-amber-700' },
	unsupported: { label: 'Unsupported', icon: 'icon-[mdi--close-circle]', style: 'text-red-700' },
} as const
</script>

{#snippet statusLabel()}
	{#if compatibility}
		{@const status = statuses[compatibility.status]}
		<div class={['flex items-center gap-1 text-xs font-semibold', status.style]}>
			<span class={['icon', status.icon]}></span>
			{_(status.label)}
			{#if compatibility.notes.length > 0}
				<InfoTooltip text={compatibility.notes.map(note => _(note)).join(' ')} align={compact ? 'left' : 'right'} />
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet credits()}
	<div class="flex items-center gap-1 text-base text-gray-500">
		<InfoTooltip class="text-gray-500 hover:text-blue-700" text={_('License: {0}', model.license.name)} href={model.license.url}>
			<span class="icon icon-[mdi--scale-balance]"></span>
		</InfoTooltip>
		<InfoTooltip class="text-gray-500 hover:text-blue-700" text={_('Model by {0}, from {1} on Hugging Face', model.author, model.repo)} href={`https://huggingface.co/${model.repo}`}>
			<span class="icon icon-[mdi--link-variant]"></span>
		</InfoTooltip>
	</div>
{/snippet}

{#snippet warnings()}
	{#each compatibility?.reasons ?? [] as reason (reason)}
		<p class="text-xs text-amber-700">{_(reason)}</p>
	{/each}
{/snippet}

<article
	class={[
		'relative flex rounded-xl border p-4',
		compact ? 'flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between' : 'h-full flex-col gap-2',
		selected && !compact ? 'border-blue-600 bg-blue-50' : 'border-gray-200',
	]}
>
	<div class={['flex flex-col gap-2', compact && 'min-w-0 sm:flex-1 sm:basis-80']}>
		<div class={['flex flex-wrap items-center gap-x-3', !compact && 'justify-between']}>
			<div class="flex items-center gap-2">
				<h3 class="font-semibold text-gray-900">{model.name}</h3>
				{@render credits()}
			</div>
			{@render statusLabel()}
		</div>
		<ul class="flex flex-wrap gap-1.5 text-xs text-gray-700 [&_li_.icon]:text-[1.1em]">
			<li class="rounded-full bg-gray-100 px-2 py-1">
				<span class="icon icon-[mdi--translate] icon-align"></span>
				{model.languages === 'english' ? _('English only') : _('Multilingual')}
			</li>
			{#if loadedOn}
				<!-- Orange tells that the processor runs it, which is slower -->
				<li class={['rounded-full font-semibold text-white', loadedOn === 'webgpu' ? 'bg-green-700' : 'bg-orange-700']}>
					<InfoTooltip
						class="px-2 py-1"
						text={loadedOn === 'webgpu'
							? _('Model ready, running on the graphics card.')
							: _('Model ready, running on the processor.')}
					>
						<span class="icon icon-[mdi--lightning-bolt]"></span>
						{size} {loadedOn === 'webgpu' ? 'GPU' : 'CPU'}
					</InfoTooltip>
				</li>
			{:else}
				<li
					class={['rounded-full px-2 py-1', cached ? 'bg-green-100 font-semibold text-green-800' : 'bg-gray-100']}
					title={cached ? _('Downloaded') : _('{0} download', size)}
				>
					<span class={['icon icon-align', cached ? 'icon-[mdi--check-circle]' : 'icon-[mdi--download]']}></span>
					{#if cached}
						<span class="sr-only">{_('Downloaded')}</span>
					{/if}
					{size}
				</li>
			{/if}
			<li class="rounded-full bg-gray-100 px-2 py-1">
				<span class="icon icon-[mdi--memory] icon-align"></span>
				{_('~{0} GB RAM', weights.memoryGB.toLocaleString(locale ?? 'en'))}
			</li>
		</ul>
		{#if features.length > 0}
			<ul class="flex flex-wrap gap-1.5 text-xs text-gray-700 [&_li_.icon]:text-[1.1em]">
				{#each features as id (id)}
					<li class="rounded-full bg-blue-100 px-2 py-1 text-blue-800">
						<span class={['icon icon-align', capabilities[id].icon]}></span>
						{_(capabilities[id].label)}
					</li>
				{/each}
			</ul>
		{/if}
		{#if compact}
			{@render warnings()}
		{/if}
	</div>

	{#if !compact}
		<!-- Warnings come after the description, to keep descriptions aligned between cards -->
		<div class="flex grow flex-col gap-2">
			<p class="text-sm text-gray-600">{_(model.description)}</p>
			{@render warnings()}
		</div>
		<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
			<ModelRating label={_('Speed')} icon="icon-[mdi--speedometer]" value={model.speed} />
			<ModelRating label={_('Accuracy')} icon="icon-[mdi--target]" value={model.accuracy} />
			<div class="ml-auto flex items-center gap-1 font-semibold text-gray-500" role="img" aria-label={score} title={score}>
				<span class="icon icon-[mdi--chart-box-outline] text-base"></span>
				{scoreModel(model)}
			</div>
		</div>
	{/if}

	{#if compact}
		<!-- Goes below, where it can wrap, rather than crushing the description of the model -->
		<div class="max-w-full self-end sm:ml-auto sm:self-center">
			{@render actions?.()}
		</div>
	{:else}
		{@render actions?.()}
	{/if}
</article>
