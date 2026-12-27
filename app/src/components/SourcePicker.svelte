<script lang="ts">
import type { SourceType } from '~/audio/capture'
import { i18nFactory } from '~/i18n'

interface Props
{
	locale?: string | undefined
	selected: SourceType
	disabled?: boolean
	/** Whether the sources capturing the screen can be picked */
	screenAudio?: boolean
	onSelect: (source: SourceType) => void
}

let { locale, selected, disabled = false, screenAudio = true, onSelect }: Props = $props()

const _ = $derived(i18nFactory(locale))

const sources = [
	{ id: 'microphone', label: 'Microphone', icon: 'icon-[mdi--microphone]' },
	{ id: 'speakers', label: 'Screen audio', icon: 'icon-[mdi--monitor-speaker]' },
	{ id: 'both', label: 'Both', icon: 'icon-[mdi--account-voice]' },
] as const
</script>

<fieldset {disabled}>
	<legend class="mb-2 text-sm font-semibold text-gray-700">{_('Audio capture source')}</legend>
	<div class="grid grid-cols-3 gap-2">
		{#each sources as source (source.id)}
			{@const unavailable = !screenAudio && source.id !== 'microphone'}
			<label
				class={[
					'flex flex-col items-center gap-1 rounded-lg border p-3 text-center text-sm transition',
					'has-focus-visible:outline-2 has-focus-visible:outline-blue-600',
					selected === source.id ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-gray-200 text-gray-700',
					disabled || unavailable ? 'opacity-50' : 'cursor-pointer hover:border-blue-400',
				]}
			>
				<input
					type="radio"
					name="source"
					class="sr-only"
					value={source.id}
					checked={selected === source.id}
					disabled={unavailable}
					onchange={() => onSelect(source.id)}
				/>
				<span class={['icon text-2xl', source.icon]}></span>
				{_(source.label)}
			</label>
		{/each}
	</div>
</fieldset>
