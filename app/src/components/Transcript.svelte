<script lang="ts">
import { onMount } from 'svelte'

import LoadingProgress from './LoadingProgress.svelte'

import { decodeAudio } from '~/audio/decode'
import type { Recording } from '~/audio/capture'
import { CancelledError, engine } from '~/engine/engine'
import type { EngineState, TranscriptionProgress } from '~/engine/engine'
import { activeJob } from '~/engine/job'
import { i18nFactory } from '~/i18n'
import { resolveLanguage } from '~/models/catalog'
import { assessModel } from '~/models/compatibility'
import { device, refreshDevice } from '~/models/device'
import { getSpeechModel } from '~/models/ranking'
import { selectedLanguage, selectedModelId, transcriptMode, showTimestamps } from '~/models/selection'

interface Props
{
	locale?: string | undefined
	recording: Recording & { url: string }
}

let { locale, recording }: Props = $props()

const _ = $derived(i18nFactory(locale))

let text = $state('')
let progress = $state.raw<TranscriptionProgress | null>(null)
let errorMessage = $state<string | null>(null)
let job = $state<string | null>(null)
let engineState = $state.raw<EngineState>(engine.state.get())
let copied = $state(false)
// Whether the model has to be loaded first, making two steps
let loadsFirst = $state(false)
// Tells apart a cancelled run from the one started after it
let run = 0

const running = $derived(job === recording.url)

onMount(() =>
{
	const unsubscribers = [
		activeJob.subscribe(value => job = value),
		engine.state.subscribe(value => engineState = value),
	]

	return () =>
	{
		unsubscribers.forEach(unsubscribe => unsubscribe())
		if (activeJob.get() === recording.url)
		{
			cancel()
		}
	}
})

export function cancel()
{
	run++
	activeJob.set(null)
	// A model being loaded is given up, a loaded one is kept
	if (engine.state.get().status === 'loading')
	{
		engine.unload()
	}
	else
	{
		engine.cancelTranscription()
	}
}

let element: HTMLDivElement

/** Started from the model card, so the progress may need to be scrolled to */
export async function transcribe()
{
	const current = ++run
	errorMessage = null
	progress = null
	text = ''
	copied = false
	loadsFirst = false
	activeJob.set(recording.url)
	element.scrollIntoView({ block: 'nearest', behavior: 'smooth' })

	try
	{
		let audio: Float32Array
		try
		{
			audio = await decodeAudio(recording.blob)
		}
		catch (error)
		{
			console.error(error)
			errorMessage = _('Could not read this audio file.')
			return
		}

		const model = getSpeechModel(selectedModelId.get())
		const compatibility = assessModel(model, device.get() ?? await refreshDevice())
		if (compatibility.status === 'unsupported')
		{
			errorMessage = _(compatibility.reasons[0]!)
			return
		}
		if (current !== run)
		{
			return
		}

		const { modelId, status } = engine.state.get()
		loadsFirst = modelId !== model.id || status === 'loading'
		await engine.load(model, compatibility.backends)
		// A cancelled transcription may still be finishing its last part
		await engine.settled()
		if (current !== run)
		{
			return
		}

		const language = resolveLanguage(model, selectedLanguage.get(), locale)
		const result = await engine.transcribe(audio, language, update =>
			{
				if (current === run)
				{
					progress = update
					text = update.text
				}
			}, {
				...'transcriptOptions' in model && { mode: transcriptMode.get() },
				...showTimestamps.get() && {
					...'transcriptOptions' in model && { timestamps: 'word' as const },
					...'segmentTimestamps' in model && { timestamps: 'segment' as const },
				},
			})
		if (current !== run)
		{
			return
		}
		text = result
		if (!text)
		{
			errorMessage = _('No speech was found.')
		}
	}
	catch (error)
	{
		if (!(error instanceof CancelledError))
		{
			console.error(error)
			errorMessage = _('Transcription failed: {0}', error instanceof Error ? error.message : String(error))
		}
	}
	finally
	{
		if (current === run)
		{
			activeJob.set(null)
		}
	}
}

async function copy()
{
	await navigator.clipboard.writeText(text)
	copied = true
}

function download()
{
	const url = URL.createObjectURL(new Blob([ text ], { type: 'text/plain' }))
	const link = document.createElement('a')
	link.href = url
	link.download = recording.filename.replace(/\.[^.]+$/, '') + '.txt'
	link.click()
	URL.revokeObjectURL(url)
}
</script>

<div bind:this={element} class={['flex flex-col gap-2', !running && !text && !errorMessage && 'hidden']}>
	{#if running}
		<div class="flex items-center justify-between gap-2 text-sm text-gray-700">
			{#if engineState.status === 'loading'}
				<div class="min-w-0 flex-1">
					<LoadingProgress {locale} progress={engineState.progress} step="1/2" />
				</div>
			{:else}
				<span>
					<span class="icon icon-[mdi--loading] icon-align animate-spin"></span>
					{progress
						? _('Transcribing… part {0} of {1}', progress.done, progress.total)
						: _('Preparing transcription…')}
					{loadsFirst ? '(2/2)' : ''}
				</span>
			{/if}
			<button type="button" class="btn btn-secondary text-sm" onclick={cancel}>{_('Cancel')}</button>
		</div>
	{/if}

	{#if errorMessage}
		<p class="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{errorMessage}</p>
	{/if}

	{#if text}
		<p class="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-100 p-3 text-gray-900">{text}</p>
		<div class="flex gap-2">
			<button type="button" class="btn btn-secondary text-sm" onclick={copy}>
				<span class="icon icon-[mdi--content-copy]"></span>
				{copied ? _('Copied') : _('Copy')}
			</button>
			<button type="button" class="btn btn-secondary text-sm" onclick={download}>
				<span class="icon icon-[mdi--download]"></span>
				{_('Download text')}
			</button>
		</div>
	{/if}
</div>
