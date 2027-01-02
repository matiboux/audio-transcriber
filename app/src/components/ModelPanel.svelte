<script lang="ts">
import { onMount } from 'svelte'

import DownloadButton from './DownloadButton.svelte'
import InfoTooltip from './InfoTooltip.svelte'
import LoadingProgress from './LoadingProgress.svelte'
import ModelCard from './ModelCard.svelte'
import ModelPicker from './ModelPicker.svelte'
import UsageInfo from './UsageInfo.svelte'
import { formatSize } from '~/audio/format'
import { benchmarking } from '~/debug/usage'
import { diarizer } from '~/diarization/diarizer'
import { downloader } from '~/engine/download'
import type { DownloadState } from '~/engine/download'
import { CancelledError, engine } from '~/engine/engine'
import type { EngineState } from '~/engine/engine'
import { activeJob } from '~/engine/job'
import { i18nFactory } from '~/i18n'
import { commonLanguages, resolveLanguage } from '~/models/catalog'
import { assessModel } from '~/models/compatibility'
import type { Backend } from '~/models/catalog'
import type { DeviceInfo } from '~/models/compatibility'
import { cachedModelIds, device, diarizationCached, refreshDevice } from '~/models/device'
import { defaultModelId, getSpeechModel } from '~/models/ranking'
import { markModelUsed } from '~/models/expiry'
import { DIARIZATION_MB } from '~/diarization/pipeline'
import { savedSpeakerCounts } from '~/diarization/saved'
import { diarization, selectedLanguage, selectedModelId, showTimestamps, speakerCount, transcriptMode } from '~/models/selection'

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
let diarize = $state(false)
let speakers = $state(0)
let savedCounts = $state.raw<number[]>([])
let speakersOn = $state<Backend | null>(null)
let speakersCached = $state(false)
let deviceInfo = $state.raw<DeviceInfo | null>(null)
let cachedIds = $state.raw<string[]>([])
let engineState = $state.raw<EngineState>(engine.state.get())
let job = $state<string | null>(null)
let download = $state.raw<DownloadState | null>(null)
let errorMessage = $state<string | null>(null)
let picker: ModelPicker
let showUsage = $state(false)

const model = $derived(getSpeechModel(modelId))
const cached = $derived(cachedIds.includes(model.id))
// Loading it now would fetch the same files twice
const downloading = $derived(download?.modelId === model.id && download.error === null)
const loadedOn = $derived(
	engineState.modelId === model.id && (engineState.status === 'ready' || engineState.status === 'transcribing')
		? engineState.backend
		: null,
)
const compatibility = $derived(deviceInfo ? assessModel(model, deviceInfo, cached) : undefined)

onMount(() =>
{
	showUsage = benchmarking()
	const unsubscribers = [
		selectedModelId.subscribe(value => modelId = value),
		selectedLanguage.subscribe(value => language = value),
		transcriptMode.subscribe(value => mode = value),
		showTimestamps.subscribe(value => timestamps = value),
		diarization.subscribe(value => diarize = value),
		speakerCount.subscribe(value => speakers = value),
		savedSpeakerCounts.subscribe(value => savedCounts = [ ...value ]),
		diarizer.loadedOn.subscribe(value => speakersOn = value),
		diarizationCached.subscribe(value => speakersCached = value),
		device.subscribe(value => deviceInfo = value),
		cachedModelIds.subscribe(value => cachedIds = [ ...value ]),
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
		for (const unsubscribe of unsubscribers)
		{
			unsubscribe()
		}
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
	<ModelCard {model} {locale} {compatibility} {cached} {loadedOn} compact>
		{#snippet actions()}
			<div class="flex flex-col items-end gap-2">
				<div class="flex flex-wrap justify-end gap-2">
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
					{#if job !== null}
						<button type="button" class="btn btn-secondary" onclick={onCancel}>
							<span class="icon icon-[mdi--close] text-lg"></span>
							{_('Cancel')}
						</button>
					{:else if engineState.status === 'idle'}
						{#if cached}
							<button
								type="button"
								class={['btn', onTranscribe ? 'btn-secondary' : 'btn-primary']}
								disabled={downloading || !compatibility || compatibility.status === 'unsupported'}
								onclick={load}
							>
								<span class="icon icon-[mdi--memory]"></span>
								{#if onTranscribe}
									{_('Load')}
								{:else}
									{compatibility?.status === 'warning' ? _('Load anyway') : _('Load model')}
								{/if}
							</button>
						{:else}
							<DownloadButton
								{locale}
								{model}
								backends={compatibility?.backends ?? []}
								primary={!onTranscribe}
								withText
							/>
						{/if}
					{:else}
						<button type="button" class="btn btn-secondary" onclick={() => engine.unload()}>
							{#if engineState.status === 'loading'}
								<span class="icon icon-[mdi--close] text-lg"></span>
								{_('Cancel')}
							{:else}
								<span class="icon icon-[mdi--eject]"></span>
								{_('Unload')}
							{/if}
						</button>
					{/if}
					<button type="button" class="btn btn-secondary" disabled={job !== null} onclick={openPicker}>
						<span class="icon icon-[mdi--swap-horizontal]"></span>
						{_('Change model')}
					</button>
				</div>
				<p class="text-right text-xs text-gray-500">{_('The model is downloaded once from Hugging Face.')}</p>
			</div>
		{/snippet}
	</ModelCard>

	<div aria-live="polite" class="text-sm [&:not(:has(*))]:-mt-2">
		{#if engineState.status === 'loading'}
			<!-- A transcription shows the progress itself -->
			{#if job === null}
				<LoadingProgress {locale} progress={engineState.progress} preparing={engineState.progress >= 1} />
			{/if}
		{/if}
		{#if downloading}
			<LoadingProgress {locale} title={_('Downloading model…')} progress={download!.progress} />
		{/if}
		{#if download?.error && download.modelId === model.id}
			<p class="rounded-lg bg-red-50 p-3 text-red-700">{_('The download failed: {0}', download.error)}</p>
		{/if}
		{#if errorMessage}
			<p class="rounded-lg bg-red-50 p-3 text-red-700">{_('The model could not be loaded: {0}', errorMessage)}</p>
		{/if}
	</div>

	<!-- Settings of the model on the left, speakers are told apart by others -->
	<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-gray-700">
		<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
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
			{/if}

			{#if 'transcriptOptions' in model || 'segmentTimestamps' in model}
				<label class="flex items-center gap-2">
					<input
						type="checkbox"
						class="h-4 w-4 accent-blue-600"
						checked={timestamps}
						onchange={event => showTimestamps.set(event.currentTarget.checked)}
					/>
					{_('Timestamps')}
				</label>
			{/if}
		</div>

		<div class="relative ml-auto flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-gray-200 bg-white px-4 py-2">
			<label class="flex items-center gap-2">
				<input
					type="checkbox"
					class="h-4 w-4 accent-blue-600"
					checked={diarize}
					onchange={event => diarization.set(event.currentTarget.checked)}
				/>
				{_('Diarization')}
			</label>
			<!-- Disabled rather than hidden, so that nothing moves -->
			<label class={['flex items-center gap-2', !diarize && 'opacity-50']}>
				{_('Speakers')}
				<select
					class="rounded-lg border border-gray-300 bg-white px-2 py-1"
					disabled={!diarize}
					value={speakers}
					onchange={event => speakerCount.set(Number(event.currentTarget.value))}
				>
					<option value={0}>{_('Auto')}</option>
					{#each [ 2, 3, 4, 5, 6 ] as count (count)}
						<option value={count}>{count}</option>
					{/each}
				</select>
			</label>
			<!-- One icon for what is known of the speakers, so that nothing moves -->
			{#if speakersOn}
				<InfoTooltip align="right" class={speakersOn === 'webgpu' ? 'text-green-700' : 'text-orange-700'} text={_('Speaker models loaded on {0}.', speakersOn === 'webgpu' ? 'GPU' : 'CPU')}>
					<span class="icon icon-[mdi--lightning-bolt] text-base"></span>
				</InfoTooltip>
			{:else if savedCounts.includes(speakers)}
				<InfoTooltip align="right" class="text-green-700" text={_('Speakers already identified for this recording.')}>
					<span class="icon icon-[mdi--check-circle] text-base"></span>
				</InfoTooltip>
			{:else}
				<InfoTooltip
					align="right"
					text={speakersCached
						? _('Speaker models downloaded.')
						: _('Diarization downloads two models ({0}).', formatSize(DIARIZATION_MB * 1e6))}
				/>
			{/if}
		</div>
	</div>

	{#if showUsage}
		<UsageInfo />
	{/if}
</section>

<ModelPicker bind:this={picker} {locale} selectedId={model.id} device={deviceInfo} {cachedIds} onSelect={select} />
