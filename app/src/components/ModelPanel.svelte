<script lang="ts">
import { onMount } from 'svelte'

import DownloadButton from './DownloadButton.svelte'
import ModelCard from './ModelCard.svelte'
import ModelPicker from './ModelPicker.svelte'
import { formatSize } from '~/audio/format'
import { downloader } from '~/engine/download'
import type { DownloadState } from '~/engine/download'
import { CancelledError, engine } from '~/engine/engine'
import type { EngineState } from '~/engine/engine'
import { activeJob } from '~/engine/job'
import { i18nFactory } from '~/i18n'
import { commonLanguages, resolveLanguage } from '~/models/catalog'
import { assessModel } from '~/models/compatibility'
import type { DeviceInfo } from '~/models/compatibility'
import { cachedModelIds, device, refreshDevice } from '~/models/device'
import { defaultModelId, getSpeechModel } from '~/models/ranking'
import { markModelUsed } from '~/models/expiry'
import { selectedLanguage, selectedModelId, transcriptMode, wordTimestamps } from '~/models/selection'

interface Props
{
	locale?: string | undefined
	/** Set when a recording is ready to be transcribed */
	onTranscribe?: (() => void) | undefined
	/** Stops the transcription in progress */
	onCancel: () => void
}

let { locale, onTranscribe, onCancel }: Props = $props()

const _ = $derived(i18nFactory(locale))

const languageNames = $derived(new Intl.DisplayNames([ locale ?? 'en' ], { type: 'language' }))

let modelId = $state<string>(defaultModelId)
let language = $state('')
let mode = $state<'verbatim' | 'clean'>('verbatim')
let timestamps = $state(false)
let deviceInfo = $state.raw<DeviceInfo | null>(null)
let cachedIds = $state.raw<string[]>([])
let engineState = $state.raw<EngineState>(engine.state.get())
let job = $state<string | null>(null)
let download = $state.raw<DownloadState | null>(null)
let errorMessage = $state<string | null>(null)
let picker: ModelPicker

const model = $derived(getSpeechModel(modelId))
const cached = $derived(cachedIds.includes(model.id))
// Loading it now would fetch the same files twice
const downloading = $derived(download?.modelId === model.id && download.error === null)
const canDiarize = $derived('diarization' in model && !!model.diarization)
const compatibility = $derived(deviceInfo ? assessModel(model, deviceInfo, cached) : undefined)

onMount(() =>
{
	const unsubscribers = [
		selectedModelId.subscribe(value => modelId = value),
		selectedLanguage.subscribe(value => language = value),
		transcriptMode.subscribe(value => mode = value),
		wordTimestamps.subscribe(value => timestamps = value),
		device.subscribe(value => deviceInfo = value),
		cachedModelIds.subscribe(value => cachedIds = value),
		activeJob.subscribe(value => job = value),
		downloader.state.subscribe(value => download = value),
		engine.state.subscribe(value =>
			{
				// Loading and transcribing count as uses, both change the status
				if (value.modelId && value.status !== 'loading' && value.status !== engineState.status)
				{
					markModelUsed(value.modelId)
				}
				// A model that just loaded is now stored by the browser
				if (value.status === 'ready' && engineState.status === 'loading')
				{
					refreshDevice()
				}
				engineState = value
			}),
	]
	refreshDevice()

	return () =>
	{
		unsubscribers.forEach(unsubscribe => unsubscribe())
		engine.unload()
	}
})

async function load()
{
	if (!compatibility)
	{
		return
	}

	errorMessage = null
	try
	{
		await engine.load(model, compatibility.backends)
	}
	catch (error)
	{
		if (!(error instanceof CancelledError))
		{
			console.error(error)
			errorMessage = error instanceof Error ? error.message : String(error)
		}
	}
}

function select(id: string)
{
	errorMessage = null
	if (id !== engineState.modelId)
	{
		// Free memory now, the new model is only loaded when needed
		engine.unload()
	}
	selectedModelId.set(id)
}

async function openPicker()
{
	picker.open()
	await refreshDevice()
}
</script>

<section class="flex flex-col gap-2" aria-label={_('Transcription model')}>
	<h2 class="text-sm font-semibold text-gray-700">{_('Transcription model')}</h2>
	<ModelCard {model} {locale} {compatibility} {cached} compact>
		{#snippet actions()}
			<div class="flex flex-wrap gap-2">
				{#if onTranscribe}
					<button
						type="button"
						class="btn btn-primary"
						disabled={job !== null || downloading || !compatibility || compatibility.status === 'unsupported'}
						onclick={onTranscribe}
					>
						<span class="icon icon-[mdi--text-recognition]"></span>
						{_('Transcribe')}
					</button>
				{/if}
				{#if !cached && engineState.status === 'idle'}
					<DownloadButton {locale} {model} backends={compatibility?.backends ?? []} />
				{/if}
				{#if job !== null}
					<button type="button" class="btn btn-secondary" onclick={onCancel}>{_('Cancel')}</button>
				{:else if engineState.status === 'idle'}
					{#if !onTranscribe}
						<button
							type="button"
							class="btn btn-primary"
							disabled={downloading || !compatibility || compatibility.status === 'unsupported'}
							onclick={load}
						>
							{compatibility?.status === 'warning' ? _('Load anyway') : _('Load model')}
						</button>
					{/if}
				{:else}
					<button type="button" class="btn btn-secondary" onclick={() => engine.unload()}>
						{engineState.status === 'loading' ? _('Cancel') : _('Unload')}
					</button>
				{/if}
				<button type="button" class="btn btn-secondary" disabled={job !== null} onclick={openPicker}>
					<span class="icon icon-[mdi--swap-horizontal]"></span>
					{_('Change model')}
				</button>
			</div>
		{/snippet}
	</ModelCard>

	<div aria-live="polite" class="text-sm">
		{#if engineState.status === 'loading'}
			{@const percent = Math.round(engineState.progress * 100)}
			<div class="flex flex-col gap-2 rounded-lg bg-blue-50 p-3 text-blue-900">
				<p class="flex items-center justify-between gap-2">
					<span class="flex items-center gap-2">
						<span class="icon icon-[mdi--loading] animate-spin"></span>
						{_('Loading model…')}
					</span>
					<span class="font-semibold tabular-nums">{percent}%</span>
				</p>
				<div
					class="h-2 overflow-hidden rounded-full bg-blue-200"
					role="progressbar"
					aria-label={_('Loading model…')}
					aria-valuemin="0"
					aria-valuemax="100"
					aria-valuenow={percent}
				>
					<div class="h-full rounded-full bg-blue-600 transition-[width] duration-300" style={`width: ${percent}%`}></div>
				</div>
			</div>
		{:else if engineState.status !== 'idle'}
			<p class="text-green-700">
				<span class="icon icon-[mdi--check-circle] icon-align"></span>
				{engineState.backend === 'webgpu'
					? _('Model ready, running on the graphics card.')
					: _('Model ready, running on the processor.')}
			</p>
		{/if}
		{#if download?.error && download.modelId === model.id}
			<p class="rounded-lg bg-red-50 p-3 text-red-700">{_('The download failed: {0}', download.error)}</p>
		{/if}
		{#if errorMessage}
			<p class="rounded-lg bg-red-50 p-3 text-red-700">{_('The model could not be loaded: {0}', errorMessage)}</p>
		{/if}
	</div>

	<div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-700">
		{#if model.languages === 'multilingual'}
			<label class="flex flex-wrap items-center gap-2">
				{_('Spoken language')}
				<select
					class="rounded-lg border border-gray-300 bg-white px-2 py-1"
					value={resolveLanguage(model, language, locale) ?? ''}
					onchange={event => selectedLanguage.set(event.currentTarget.value)}
				>
					{#if 'detectsLanguage' in model}
						<option value="">{_('Auto')}</option>
					{/if}
					{#each ('languageCodes' in model ? model.languageCodes : commonLanguages) as code (code)}
						<option value={code}>{languageNames.of(code)}</option>
					{/each}
				</select>
			</label>
		{/if}

		{#if 'transcriptOptions' in model}
			<label class="flex items-center gap-2" title={_('Clean removes hesitations and repetitions.')}>
				{_('Mode')}
				<select
					class="rounded-lg border border-gray-300 bg-white px-2 py-1"
					value={mode}
					onchange={event => transcriptMode.set(event.currentTarget.value as 'verbatim' | 'clean')}
				>
					<option value="verbatim">{_('Verbatim')}</option>
					<option value="clean">{_('Clean')}</option>
				</select>
			</label>
			<label class="flex items-center gap-2">
				<input
					type="checkbox"
					class="h-4 w-4 accent-blue-600"
					checked={timestamps}
					onchange={event => wordTimestamps.set(event.currentTarget.checked)}
				/>
				{_('Timestamps')}
			</label>
		{/if}

		<label
			class={['flex items-center gap-2', !canDiarize && 'opacity-50']}
			title={canDiarize ? undefined : _('Not available with this model')}
		>
			<input type="checkbox" class="h-4 w-4 accent-blue-600" disabled={!canDiarize} />
			{_('Diarization (future feature)')}
		</label>
	</div>

	<p class="text-xs text-gray-500">
		{_('The model is downloaded once from Hugging Face.')}
		{#if deviceInfo?.freeStorageMB != null}
			{_('Free space for models: {0}.', formatSize(deviceInfo.freeStorageMB * 1e6))}
		{/if}
	</p>
</section>

<ModelPicker bind:this={picker} {locale} selectedId={model.id} device={deviceInfo} {cachedIds} onSelect={select} />
