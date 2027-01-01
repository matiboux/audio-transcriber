<script lang="ts">
import { onMount } from 'svelte'
import { persistentAtom } from '@nanostores/persistent'

import AudioPlayer from './AudioPlayer.svelte'
import ModelPanel from './ModelPanel.svelte'
import SourcePicker from './SourcePicker.svelte'
import Transcript from './Transcript.svelte'
import { createBackup, discardInterrupted, findInterrupted } from '~/audio/backup'
import type { Backup, Interrupted } from '~/audio/backup'
import { CaptureError, startCapture } from '~/audio/capture'
import type { CaptureErrorCode, CaptureSession, Recording, RecordingKind, SourceType } from '~/audio/capture'
import { formatDuration, formatSize } from '~/audio/format'
import { isTooLong } from '~/audio/length'
import { loadRecordings, saveRecordings } from '~/audio/store'
import { getScreenAudioSupport, isFirefox, screenAudioConfirmed } from '~/audio/support'
import type { ScreenAudioSupport } from '~/audio/support'
import type { DeviceInfo } from '~/models/compatibility'
import { engine } from '~/engine/engine'
import { i18nFactory } from '~/i18n'
import { device, refreshDevice } from '~/models/device'
import { deleteUnusedModels } from '~/models/expiry'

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
	'microphone-missing': 'No microphone was found.',
	'microphone-busy': 'The microphone is unavailable. Check that no other app is using it and that your system allows the browser to use it.',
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
const selectedMicrophone = persistentAtom<string>('selectedMicrophone', '')

let source = $state<SourceType>('both')
let microphoneId = $state('')
let microphones = $state.raw<MediaDeviceInfo[]>([])
let keepIndividual = $state(false)
let screenSupport = $state<ScreenAudioSupport>('available')
// Models run noticeably slower there
let firefox = $state(false)
// Lets the user check whether an update added the missing support
let tryScreenAudio = $state(false)
let phase = $state<'idle' | 'starting' | 'recording' | 'stopping' | 'done'>('idle')
let recordings = $state.raw<(Recording & { url: string })[]>([])
let errorMessage = $state<string | null>(null)
let errorDetail = $state('')
// Kept to come back to it until a new recording replaces it
let lastRecordings = $state.raw<Recording[]>([])
let saving = $state<'saved' | 'pending' | 'failed'>('saved')
// A capture cut short by the page closing, offered back
let interrupted = $state.raw<Interrupted | null>(null)
// Length of each recording shown, once its player knows it
let durations = $state<Record<string, number>>({})
let deviceInfo = $state.raw<DeviceInfo | null>(null)
let elapsed = $state(0)
let size = $state(0)
let level = $state(0)
// Name of a microphone that has picked up nothing
let silentMicrophone = $state<string | null>(null)
let dragging = $state(false)

let session: CaptureSession | null = null
let backup: Backup | null = null
let frame = 0
let destroyed = false
let fileInput: HTMLInputElement
let transcript = $state<Transcript>()

const screenAudio = $derived(screenSupport === 'available' || (screenSupport === 'unlikely' && tryScreenAudio))
// The stored preference is kept for the browsers able to follow it
const activeSource = $derived<SourceType>(screenAudio ? source : 'microphone')
// The mix of all sources when individual tracks were kept too
const mainRecording = $derived(
	phase === 'done' ? recordings.find(({ kind }) => kind === 'combined') ?? recordings[0] : undefined,
)
const long = $derived(!!mainRecording && isTooLong(durations[mainRecording.url] ?? 0, deviceInfo))
const busy = $derived(phase === 'starting' || phase === 'recording' || phase === 'stopping')

onMount(() =>
{
	firefox = isFirefox(navigator.userAgent)
	// Read the stored preferences after hydration, the server only knows the defaults
	const unsubscribers = [
		device.subscribe(value => deviceInfo = value),
		selectedSource.subscribe(value => source = value),
		selectedMicrophone.subscribe(value => microphoneId = value),
		screenAudioConfirmed.subscribe(value => screenSupport = getScreenAudioSupport(navigator, value)),
	]
	// Done here so downloads also expire while transcription is disabled
	deleteUnusedModels(engine.state.get().modelId)
		.catch(error => console.error(error))
		.finally(refreshDevice)

	restoreRecordings()
	findInterrupted()
		.then(found => interrupted = found)
		.catch(error => console.error(error))
	listMicrophones()
	navigator.mediaDevices?.addEventListener('devicechange', listMicrophones)

	return () =>
	{
		destroyed = true
		navigator.mediaDevices?.removeEventListener('devicechange', listMicrophones)
		for (const unsubscribe of unsubscribers)
		{
			unsubscribe()
		}
		cancelAnimationFrame(frame)
		session?.stop()
		// Kept, to be offered back
		backup?.close()
		clearRecordings()
	}
})

// Browsers only name the devices once microphone access was granted
async function listMicrophones()
{
	const devices = await navigator.mediaDevices?.enumerateDevices().catch(() => []) ?? []
	microphones = devices.filter(device => device.kind === 'audioinput' && device.deviceId && device.label)
}

function clearRecordings()
{
	for (const { url } of recordings)
	{
		URL.revokeObjectURL(url)
	}
	recordings = []
}

function showRecordings(results: Recording[])
{
	clearRecordings()
	recordings = results.map(recording => ({ ...recording, url: URL.createObjectURL(recording.blob) }))
	phase = 'done'
}

// Saves a new recording or file over the previous one.
// `saved` is called once it is, so that copies of it can be deleted.
function keepRecordings(results: Recording[], saved?: () => Promise<void>)
{
	showRecordings(results)

	// An empty capture must not overwrite a real recording
	if (results.every(({ blob }) => blob.size === 0))
	{
		saved?.().catch(error => console.error(error))
		return
	}

	lastRecordings = results
	saving = 'pending'
	saveRecordings(results).then(
		() =>
		{
			saving = 'saved'
			saved?.().catch(error => console.error(error))
		},
		error =>
		{
			console.error(error)
			saving = 'failed'
		},
	)
}

function recover()
{
	if (!interrupted || busy)
	{
		return
	}

	const { id, recordings: found } = interrupted
	interrupted = null
	reset()
	keepRecordings(found, () => discardInterrupted(id))
}

function dismissInterrupted()
{
	if (interrupted)
	{
		discardInterrupted(interrupted.id).catch(error => console.error(error))
		interrupted = null
	}
}

async function restoreRecordings()
{
	const stored = await loadRecordings().catch(error =>
		{
			console.error(error)
			return []
		})

	// Too late if something else was started meanwhile
	if (stored.length > 0 && lastRecordings.length === 0 && phase === 'idle')
	{
		lastRecordings = stored
		showRecordings(stored)
	}
}

function reset()
{
	clearRecordings()
	errorMessage = null
	errorDetail = ''
	elapsed = 0
	size = 0
	silentMicrophone = null
	phase = 'idle'
}

async function start()
{
	reset()
	phase = 'starting'
	const requested = activeSource
	const copy = createBackup()

	try
	{
		const started = await startCapture(requested, keepIndividual, stop, microphoneId, copy.write)
		if (destroyed)
		{
			await started.stop()
			await copy.discard()
			return
		}
		backup = copy
		session = started
		if (requested !== 'microphone')
		{
			screenAudioConfirmed.set(true)
		}
	}
	catch (error)
	{
		console.error(error)
		copy.discard().catch(failure => console.error(failure))
		errorMessage = error instanceof CaptureError
			? errorMessages[error.code]
			: 'Audio capture failed: {0}'
		errorDetail = error instanceof Error ? error.message : String(error)
		if (screenSupport === 'unlikely' && error instanceof CaptureError && error.code === 'screen-audio')
		{
			errorMessage = 'This browser still does not share screen audio.'
			tryScreenAudio = false
		}
		phase = 'idle'
		return
	}

	phase = 'recording'
	listMicrophones()
	const startedAt = performance.now()
	const update = () =>
	{
		elapsed = (performance.now() - startedAt) / 1000
		size = session?.size() ?? 0
		level = session?.level() ?? 0
		const microphone = session?.microphone()
		// Leave the device a moment to wake up before warning
		silentMicrophone = microphone?.silent && elapsed > 3 ? microphone.label : null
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
	const copy = backup
	backup = null
	// Released even when saving fails, to be offered back after a reload
	await copy?.close()
	keepRecordings(results, copy?.discard)
}

function loadFile(file: File | undefined)
{
	if (!file || busy)
	{
		return
	}

	if (file.type && !/^(audio|video)\//.test(file.type))
	{
		errorMessage = 'This file is not an audio file.'
		return
	}
	reset()
	size = file.size
	keepRecordings([ { kind: 'upload', blob: file, filename: file.name } ])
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
	if (phase === 'recording' || saving !== 'saved')
	{
		event.preventDefault()
	}
}
</script>

<svelte:window onbeforeunload={onBeforeUnload} />

<div class={['flex flex-col gap-6', userClass]}>

	<section
		class={[
			'flex flex-col gap-4 rounded-xl border-2 border-dashed p-4 transition',
			dragging ? 'border-blue-600 bg-blue-50' : 'border-gray-200',
		]}
		aria-label={phase === 'done' ? _('Last recording') : _('Audio input')}
		ondragover={onDragOver}
		ondragleave={() => dragging = false}
		ondrop={onDrop}
	>
		{#if phase === 'done'}
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="text-sm font-semibold text-gray-700">{_('Last recording')}</h2>
				<div class="flex flex-wrap items-center gap-3">
					<button type="button" class="btn btn-primary text-sm" onclick={reset}>
						<span class="icon icon-[mdi--plus]"></span>
						{_('New recording')}
					</button>
					<p class="text-xs text-gray-500">{_('or drop an audio file here')}</p>
				</div>
			</div>
			<ul class="flex flex-col gap-3">
				{#each recordings as recording (recording.url)}
					<li class="flex flex-col gap-2 rounded-xl border border-gray-200 p-3">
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
						<AudioPlayer {locale} src={recording.url} onDuration={seconds => durations[recording.url] = seconds} />
					</li>
				{/each}
			</ul>
		{:else}
			<SourcePicker
				{locale}
				selected={activeSource}
				disabled={busy}
				{screenAudio}
				onSelect={value => selectedSource.set(value)}
			/>

			{#if !screenAudio || firefox}
				<!-- One block, so that both notes read as consecutive lines -->
				<div class="text-xs">
					{#if !screenAudio}
						<p class="text-gray-500">
							{#if screenSupport === 'unlikely'}
								{_('Firefox does not share screen audio yet.')}
								<button type="button" class="cursor-pointer underline" disabled={busy} onclick={() => tryScreenAudio = true}>
									{_('Try anyway')}
								</button>
							{:else}
								{_('This browser cannot share the screen.')}
							{/if}
						</p>
					{/if}
					{#if firefox}
						<p class="text-amber-700">
							<span class="icon icon-[mdi--alert] icon-align"></span>
							{_('Transcription can be much slower in Firefox. A Chromium browser, such as Chrome or Edge, is recommended.')}
						</p>
					{/if}
				</div>
			{/if}

			{#if activeSource !== 'speakers' && microphones.length > 0}
				<label class="flex items-center gap-2 text-sm text-gray-700">
					{_('Microphone')}
					<select
						class="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1"
						disabled={busy}
						value={microphones.some(device => device.deviceId === microphoneId) ? microphoneId : ''}
						onchange={event => selectedMicrophone.set(event.currentTarget.value)}
					>
						<option value="">{_('Default microphone')}</option>
						{#each microphones as device (device.deviceId)}
							<option value={device.deviceId}>{device.label}</option>
						{/each}
					</select>
				</label>
			{/if}

			{#if activeSource === 'both'}
				<label class="flex items-center gap-2 text-sm text-gray-700">
					<input type="checkbox" class="h-4 w-4 accent-blue-600" bind:checked={keepIndividual} disabled={busy} />
					{_('Also keep individual recordings')}
				</label>
			{/if}

			<div class="flex flex-col gap-1">
				<div class="flex flex-wrap items-center justify-center gap-3">
					{#if phase === 'recording' || phase === 'stopping'}
						<button type="button" class="btn btn-danger px-6" disabled={phase === 'stopping'} onclick={stop}>
							<span class="icon icon-[mdi--stop]"></span>
							{_('Stop Capture')}
						</button>
					{:else}
						<button type="button" class="btn btn-primary px-6" disabled={phase === 'starting'} onclick={start}>
							<span class="icon icon-[mdi--record]"></span>
							{phase === 'starting' ? _('Waiting for permission…') : _('Start Capture')}
						</button>
						<button type="button" class="btn btn-secondary" disabled={busy} onclick={() => fileInput.click()}>
							<span class="icon icon-[mdi--upload]"></span>
							{_('Upload Recording')}
						</button>
					{/if}
				</div>
				{#if phase === 'recording'}
					<div class="flex flex-col gap-2 pt-2">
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
			</div>

			{#if phase === 'idle' && lastRecordings.length > 0}
				<button type="button" class="cursor-pointer self-center text-xs text-gray-600 underline" onclick={() => showRecordings(lastRecordings)}>
					{_('Show the last recording')}
				</button>
			{/if}
		{/if}
		<input type="file" accept="audio/*" class="hidden" bind:this={fileInput} onchange={onFileChange} />
	</section>

	<!-- Stays in the page to announce messages, without its gap while empty -->
	<div aria-live="polite" class="[&:not(:has(p))]:-mt-6">
		{#if saving === 'failed'}
			<p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
				<span class="icon icon-[mdi--alert] icon-align"></span>
				{_('This recording could not be saved in the browser. Download it before leaving the page.')}
			</p>
		{/if}
		{#if silentMicrophone !== null}
			<p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
				<span class="icon icon-[mdi--microphone-off] icon-align"></span>
				{_('No sound from the microphone “{0}”. Check that it is not muted, or pick another one.', silentMicrophone || '?')}
			</p>
		{/if}
		{#if errorMessage}
			<p id="error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">
				<span class="icon icon-[mdi--alert] icon-align"></span>
				{_(errorMessage, errorDetail)}
			</p>
		{/if}
	</div>

	{#if interrupted && !busy}
		<div class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">
			<p>
				<span class="icon icon-[mdi--alert] icon-align"></span>
				{_('A recording was interrupted before it was saved.')}
			</p>
			<div class="flex gap-2">
				<button type="button" class="btn btn-primary text-sm" onclick={recover}>{_('Recover')}</button>
				<button type="button" class="btn btn-secondary text-sm" onclick={dismissInterrupted}>{_('Discard')}</button>
			</div>
		</div>
	{/if}

	{#if long}
		<p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
			<span class="icon icon-[mdi--alert] icon-align"></span>
			{_('This is a long recording. Transcribing it needs a lot of memory and may crash the page on this device.')}
		</p>
	{/if}

	<ModelPanel
		{locale}
		onTranscribe={mainRecording ? () => transcript?.transcribe() : undefined}
		onCancel={() => transcript?.cancel()}
	/>

	{#if mainRecording}
		<!-- A new recording starts with an empty transcription -->
		{#key mainRecording.url}
			<Transcript bind:this={transcript} {locale} recording={mainRecording} />
		{/key}
	{/if}

</div>
