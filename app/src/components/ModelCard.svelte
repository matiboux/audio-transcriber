<script lang="ts">
import type { Snippet } from 'svelte'

import ModelRating from './ModelRating.svelte'
import { formatSize } from '~/audio/format'
import { i18nFactory } from '~/i18n'
import type { SpeechModel } from '~/models/catalog'

interface Props
{
	model: SpeechModel
	locale?: string | undefined
	selected?: boolean
	/** Single row layout, to show the current model in the page */
	compact?: boolean
	actions?: Snippet
}

let { model, locale, selected = false, compact = false, actions }: Props = $props()

const _ = $derived(i18nFactory(locale))
</script>

<article
	class={[
		'flex gap-3 rounded-xl border p-4',
		compact ? 'flex-wrap items-center justify-between' : 'h-full flex-col',
		selected && !compact ? 'border-blue-600 bg-blue-50' : 'border-gray-200',
	]}
>
	<div class="space-y-2">
		<h3 class="font-semibold text-gray-900">{model.name}</h3>
		<ul class="flex flex-wrap gap-1.5 text-xs text-gray-700">
			<li class="rounded-full bg-gray-100 px-2 py-1">
				<span class="icon icon-[mdi--translate] icon-align"></span>
				{model.languages === 'english' ? _('English only') : _('Multilingual')}
			</li>
			<li class="rounded-full bg-gray-100 px-2 py-1">
				<span class="icon icon-[mdi--download] icon-align"></span>
				{_('{0} download', formatSize(model.downloadMB * 1e6))}
			</li>
			<li class="rounded-full bg-gray-100 px-2 py-1">
				<span class="icon icon-[mdi--memory] icon-align"></span>
				{_('~{0} GB memory', model.memoryGB)}
			</li>
		</ul>
	</div>

	{#if !compact}
		<p class="grow text-sm text-gray-600">{_(model.description)}</p>
		<div class="space-y-1 text-xs text-gray-600">
			<ModelRating label={_('Speed')} value={model.speed} />
			<ModelRating label={_('Accuracy')} value={model.accuracy} />
		</div>
	{/if}

	{@render actions?.()}
</article>
