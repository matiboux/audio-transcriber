<script lang="ts">
import { onMount } from 'svelte'
import { persistentAtom } from '@nanostores/persistent'

import ModelCard from './ModelCard.svelte'
import ModelPicker from './ModelPicker.svelte'
import SourcePicker from './SourcePicker.svelte'
import { CaptureError, startCapture } from '~/audio/capture'
import type { CaptureErrorCode, CaptureSession, Recording, RecordingKind, SourceType } from '~/audio/capture'
import { formatDuration, formatSize } from '~/audio/format'
import { i18nFactory } from '~/i18n'
import { defaultModelId, getSpeechModel } from '~/models/catalog'
import { selectedModelId } from '~/models/selection'

interface Props
{
	class?: string
	locale?: string | undefined
}

let { class: userClass, locale }: Props = $props()

const _ = $derived(i18nFactory(locale))

const errorMessages: Record<CaptureErrorCode, string> = {
	'unsupported': 'This browser cannot record audio. You can still upload a file.',
	'microphone': 'Could not access the microphone. Check the browser permissions.',
	'screen': 'Screen sharing was cancelled or refused.',
	'screen-audio': 'No audio was shared. Enable audio sharing in the screen sharing dialog.',
}

const recordingLabels: Record<RecordingKind, string> = {
	microphone: 'Microphone Recording',
	speakers: 'Screen Audio Recording',
	combined: 'Combined Audio Recording',
	upload: 'Uploaded file',
}

const selectedSource = persistentAtom<SourceType>('selectedSource', 'both')

let source = $state<SourceType>('both')
let modelId = $state<string>(defaultModelId)
let keepIndividual = $state(false)
let phase = $state<'idle' | 'starting' | 'recording' | 'stopping' | 'done'>('idle')
let recordings = $state.raw<(Recording & { url: string })[]>([])
let errorMessage = $state<string | null>(null)
let elapsed = $state(0)
let size = $state(0)
let level = $state(0)
let dragging = $state(false)

let session: CaptureSession | null = null
let frame = 0
let destroyed = false
let fileInput: HTMLInputElement
let picker: ModelPicker

const busy = $derived(phase === 'starting' || phase === 'recording' || phase === 'stopping')

onMount(() =>
{
	// Read the stored preferences after hydration, the server only knows the defaults
	const unsubscribers = [
		selectedSource.subscribe(value => source = value),
		selectedModelId.subscribe(value => modelId = value),
	]

	return () =>
	{
		destroyed = true
		unsubscribers.forEach(unsubscribe => unsubscribe())
		cancelAnimationFrame(frame)
		session?.stop()
		clearRecordings()
	}
})

function clearRecordings()
{
	recordings.forEach(({ url }) => URL.revokeObjectURL(url))
	recordings = []
}

function showRecordings(results: Recording[])
{
	clearRecordings()
	recordings = results.map(recording => ({ ...recording, url: URL.createObjectURL(recording.blob) }))
	phase = 'done'
}

function reset()
{
	clearRecordings()
	errorMessage = null
	elapsed = 0
	size = 0
	phase = 'idle'
}

async function start()
{
	reset()
	phase = 'starting'

	try
	{
		const started = await startCapture(source, keepIndividual, stop)
		if (destroyed)
		{
			await started.stop()
			return
		}
		session = started
	}
	catch (error)
	{
		console.error(error)
		errorMessage = error instanceof CaptureError
			? errorMessages[error.code]
			: 'Audio capture failed.'
		phase = 'idle'
		return
	}

	phase = 'recording'
	const startedAt = performance.now()
	const update = () =>
	{
		elapsed = (performance.now() - startedAt) / 1000
		size = session?.size() ?? 0
		level = session?.level() ?? 0
		frame = requestAnimationFrame(update)
	}
	update()
}

async function stop()
{
	if (phase !== 'recording' || !session)
	{
		return
	}

	phase = 'stopping'
	cancelAnimationFrame(frame)
	level = 0
	const results = await session.stop()
	session = null
	showRecordings(results)
}

function loadFile(file: File | undefined)
{
	if (!file || busy)
	{
		return
	}

	reset()
	if (file.type && !/^(audio|video)\//.test(file.type))
	{
		errorMessage = 'This file is not an audio file.'
		return
	}
	size = file.size
	showRecordings([ { kind: 'upload', blob: file, filename: file.name } ])
}

function onFileChange()
{
	loadFile(fileInput.files?.[0])
	// Allow picking the same file again
	fileInput.value = ''
}

function onDrop(event: DragEvent)
{
	event.preventDefault()
	dragging = false
	loadFile(event.dataTransfer?.files[0])
}

function onDragOver(event: DragEvent)
{
	if (event.dataTransfer?.types.includes('Files'))
	{
		event.preventDefault()
		dragging = !busy
	}
}

function onBeforeUnload(event: BeforeUnloadEvent)
{
	if (phase === 'recording')
	{
		event.preventDefault()
	}
}
</script>

<svelte:window onbeforeunload={onBeforeUnload} />

<div class={['space-y-6', userClass]}>

	<section class="space-y-2" aria-label={_('Transcription model')}>
		<h2 class="text-sm font-semibold text-gray-700">{_('Transcription model')}</h2>
		<ModelCard model={getSpeechModel(modelId)} {locale} compact>
			{#snippet actions()}
				<button type="button" class="btn btn-secondary" disabled={busy} onclick={() => picker.open()}>
					<span class="icon icon-[mdi--swap-horizontal]"></span>
					{_('Change model')}
				</button>
			{/snippet}
		</ModelCard>
		<p class="text-xs text-gray-500">
			{_('Transcription is not available yet. Your choice is saved for later.')}
		</p>
	</section>

	<ModelPicker bind:this={picker} {locale} selectedId={getSpeechModel(modelId).id} onSelect={id => selectedModelId.set(id)} />

	<section
		class={[
			'space-y-4 rounded-xl border-2 border-dashed p-4 transition',
			dragging ? 'border-blue-600 bg-blue-50' : 'border-gray-200',
		]}
		aria-label={_('Audio input')}
		ondragover={onDragOver}
		ondragleave={() => dragging = false}
		ondrop={onDrop}
	>
		<SourcePicker {locale} selected={source} disabled={busy} onSelect={value => selectedSource.set(value)} />

		{#if source === 'both'}
			<label class="flex items-center gap-2 text-sm text-gray-700">
				<input type="checkbox" class="h-4 w-4 accent-blue-600" bind:checked={keepIndividual} disabled={busy} />
				{_('Also keep individual recordings')}
			</label>
		{/if}

		<div class="flex flex-wrap items-center justify-center gap-3">
			{#if phase === 'recording' || phase === 'stopping'}
				<button type="button" class="btn btn-danger px-6 py-3" disabled={phase === 'stopping'} onclick={stop}>
					<span class="icon icon-[mdi--stop]"></span>
					{_('Stop Capture')}
				</button>
			{:else}
				<button type="button" class="btn btn-primary px-6 py-3" disabled={phase === 'starting'} onclick={start}>
					<span class="icon icon-[mdi--record]"></span>
					{phase === 'starting' ? _('Waiting for permission…') : _('Start Capture')}
				</button>
				<button type="button" class="btn btn-secondary py-3" disabled={busy} onclick={() => fileInput.click()}>
					<span class="icon icon-[mdi--upload]"></span>
					{_('Upload Recording')}
				</button>
			{/if}
		</div>
		<input type="file" accept="audio/*" class="hidden" bind:this={fileInput} onchange={onFileChange} />

		{#if phase === 'recording'}
			<div class="space-y-2">
				<div class="flex items-center justify-center gap-3 text-gray-700">
					<span class="h-3 w-3 animate-pulse rounded-full bg-red-600"></span>
					<span class="font-mono text-2xl" role="timer">{formatDuration(elapsed)}</span>
					<span class="text-sm">{formatSize(size)}</span>
				</div>
				<meter class="h-3 w-full" min="0" max="1" value={level} aria-label={_('Input level')}></meter>
			</div>
		{:else}
			<p class="text-center text-xs text-gray-500">{_('or drop an audio file here')}</p>
		{/if}
	</section>

	<div aria-live="polite">
		{#if errorMessage}
			<p id="error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">
				<span class="icon icon-[mdi--alert] icon-align"></span>
				{_(errorMessage)}
			</p>
		{/if}
	</div>

	{#if phase === 'done'}
		<section class="space-y-3" aria-label={_('Recordings')}>
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-sm font-semibold text-gray-700">{_('Recordings')}</h2>
				<button type="button" class="btn btn-secondary text-sm" onclick={reset}>{_('Reset')}</button>
			</div>
			<ul class="space-y-3">
				{#each recordings as recording (recording.url)}
					<li class="space-y-2 rounded-xl border border-gray-200 p-3">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div class="min-w-0">
								<p class="font-semibold text-gray-900">{_(recordingLabels[recording.kind])}</p>
								<p class="truncate text-xs text-gray-500">{recording.filename} · {formatSize(recording.blob.size)}</p>
							</div>
							<a class="btn btn-primary text-sm" href={recording.url} download={recording.filename}>
								<span class="icon icon-[mdi--download]"></span>
								{_('Download')}
							</a>
						</div>
						<audio class="w-full" controls src={recording.url}></audio>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

</div>
