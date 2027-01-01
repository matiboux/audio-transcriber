<script lang="ts">
import { onMount } from 'svelte'

import LoadingProgress from './LoadingProgress.svelte'
import TaskTime from './TaskTime.svelte'

import { decodeAudio } from '~/audio/decode'
import { formatTimeSpan } from '~/audio/format'
import { formatSubtitles } from '~/audio/subtitles'
import type { SubtitleFormat } from '~/audio/subtitles'
import type { Cue } from '~/audio/timestamps'
import { fingerprint, loadSavedSpeakerCounts, loadSpeakerTurns, loadTranscript, saveSpeakerTurns, saveTranscript } from '~/audio/store'
import type { Recording } from '~/audio/capture'
import { logInfo } from '~/debug/log'
import { diarizer } from '~/diarization/diarizer'
import { DIARIZATION_VERSION } from '~/diarization/pipeline'
import { savedSpeakerCounts } from '~/diarization/saved'
import { CancelledError, engine } from '~/engine/engine'
import { countTranscription } from '~/funding/funding'
import type { EngineState, TranscriptionProgress } from '~/engine/engine'
import { activeJob } from '~/engine/job'
import { i18nFactory } from '~/i18n'
import { resolveLanguage } from '~/models/catalog'
import { assessModel } from '~/models/compatibility'
import { device, refreshDevice } from '~/models/device'
import { getSpeechModel } from '~/models/ranking'
import { diarization, selectedLanguage, selectedModelId, showTimestamps, speakerCount, transcriptMode } from '~/models/selection'

interface Props
{
	locale?: string | undefined
	recording: Recording & { url: string }
}

let { locale, recording }: Props = $props()

const _ = $derived(i18nFactory(locale))

let text = $state('')
let cues = $state.raw<Cue[]>([])
let progress = $state.raw<TranscriptionProgress | null>(null)
let errorMessage = $state<string | null>(null)
let job = $state<string | null>(null)
let engineState = $state.raw<EngineState>(engine.state.get())
let copied = $state(false)
// Finding the speakers and loading the model are steps before the transcription itself.
// Which ones there are is settled at the start, so that the numbering holds.
let phase = $state<'speakers' | 'model' | 'transcription'>('transcription')
let speakersProgress = $state(0)
let speakersStep = $state<'loading' | 'analysing'>('loading')
// From the click to the finished text, in seconds
let took = $state<number | null>(null)
let startedAt = $state(0)
let findsSpeakers = $state(false)
let loadsFirst = $state(false)
// The component is made anew for each recording
let mounted = false
// Tells apart a cancelled run from the one started after it
let run = 0

const running = $derived(job === recording.url)
// Still being written, or given up before the end
const partial = $derived(running || took === null)
const speed = $derived(progress?.tokensPerSecond === undefined ? null : `${progress.tokensPerSecond.toFixed(1)} tokens/s`)
const steps = $derived(1 + Number(findsSpeakers) + Number(loadsFirst))

// Hashing reads the whole recording, so it is only done once
let identified: Promise<string | null>

/** Brings back what was transcribed of this recording, possibly before a reload */
async function restore()
{
	const key = await identified
	const saved = key ? await loadTranscript(key) : null
	// Too late if a new transcription was started meanwhile
	if (saved && mounted && run === 0)
	{
		text = saved.text
		cues = saved.cues ?? []
		took = saved.took
	}
}

function keep(result: string, duration: number | null)
{
	const timed = cues
	identified
		.then(key => key ? saveTranscript({ recording: key, text: result, cues: timed, took: duration }) : undefined)
		.catch(error => console.error(error))
}

onMount(() =>
{
	const unsubscribers = [
		activeJob.subscribe(value => job = value),
		engine.state.subscribe(value => engineState = value),
	]
	mounted = true
	identified = fingerprint(recording.blob).catch(() => null)
	// Tells the page what was saved for this recording, possibly before a reload
	identified
		.then(key => key ? loadSavedSpeakerCounts(key, DIARIZATION_VERSION) : [])
		.then(counts => mounted && savedSpeakerCounts.set(counts))
		.catch(error => console.error(error))
	restore().catch(error => console.error(error))

	return () =>
	{
		mounted = false
		savedSpeakerCounts.set([])
		for (const unsubscribe of unsubscribers)
		{
			unsubscribe()
		}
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
	diarizer.cancel()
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
	startedAt = performance.now()
	took = null
	errorMessage = null
	progress = null
	text = ''
	cues = []
	copied = false
	speakersProgress = 0
	speakersStep = 'loading'
	// Finding the speakers takes a while, so it is only done once per recording and setting
	const diarize = diarization.get()
	const speakers = speakerCount.get()
	const key = diarize ? await identified : null
	const saved = key ? await loadSpeakerTurns(key, speakers, DIARIZATION_VERSION).catch(() => null) : null
	if (current !== run)
	{
		return
	}
	findsSpeakers = diarize && !saved
	if (saved)
	{
		logInfo('Reusing the speakers saved for this recording')
	}
	const model = getSpeechModel(selectedModelId.get())
	const { modelId, status } = engine.state.get()
	loadsFirst = modelId !== model.id || status === 'loading'
	phase = findsSpeakers ? 'speakers' : loadsFirst ? 'model' : 'transcription'
	activeJob.set(recording.url)
	const uncount = countTranscription()
	let completed = false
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

		let turns: { start: number, end: number, label: string }[] | undefined
		if (diarize)
		{
			// The worker takes the samples it is given
			const found = saved ?? await diarizer.run(audio.slice(), speakers, update =>
				{
					if (current === run)
					{
						// Its own models take the start of the bar, the recording the rest
						speakersStep = update.step
						speakersProgress = update.step === 'loading' ? update.progress * 0.3 : 0.3 + update.progress * 0.7
					}
				})
			if (current !== run)
			{
				return
			}
			if (key && !saved)
			{
				saveSpeakerTurns(key, speakers, DIARIZATION_VERSION, found)
					.then(() => loadSavedSpeakerCounts(key, DIARIZATION_VERSION))
					// The recording may have been replaced meanwhile
					.then(counts => mounted && savedSpeakerCounts.set(counts))
					.catch(error => console.error(error))
			}
			if (!found.length)
			{
				errorMessage = _('No speech was found.')
				return
			}
			turns = found.map(({ start, end, speaker }) => ({ start, end, label: _('Speaker {0}', speaker + 1) }))
		}

		phase = loadsFirst ? 'model' : 'transcription'
		await engine.load(model, compatibility.backends)
		// A cancelled transcription may still be finishing its last part
		await engine.settled()
		if (current !== run)
		{
			return
		}

		phase = 'transcription'

		const language = resolveLanguage(model, selectedLanguage.get(), locale)
		const result = await engine.transcribe(audio, language, update =>
			{
				if (current === run)
				{
					progress = update
					// What was copied no longer is the whole of it
					copied = copied && text === update.text
					text = update.text
					cues = update.cues ?? []
					// Kept as it grows, in case the page is closed before the end
					if (text)
					{
						keep(text, null)
					}
				}
			}, {
				...turns && { turns },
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
		else
		{
			took = (performance.now() - startedAt) / 1000
			completed = true
			keep(text, took)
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
		// Cancelled or failed
		if (!completed)
		{
			uncount()
		}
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

function save(content: string, type: string, extension: string)
{
	const url = URL.createObjectURL(new Blob([ content ], { type }))
	const link = document.createElement('a')
	link.href = url
	link.download = `${recording.filename.replace(/\.[^.]+$/, '')}${partial ? '_partial' : ''}.${extension}`
	link.click()
	URL.revokeObjectURL(url)
}

const download = () => save(text, 'text/plain', 'txt')

const downloadSubtitles = (format: SubtitleFormat) =>
	save(formatSubtitles(cues, format), format === 'vtt' ? 'text/vtt' : 'application/x-subrip', format)
</script>

<div bind:this={element} class={['flex flex-col gap-2', !running && !text && !errorMessage && 'hidden']}>
	{#if running}
		<div class="flex items-center justify-between gap-2 text-sm text-gray-700">
			{#if phase === 'speakers'}
				<div class="min-w-0 flex-1">
					<LoadingProgress
						{locale}
						title={_('Identifying speakers…')}
						progress={speakersProgress}
						step={`1/${steps}`}
						stage={speakersStep}
						timed={speakersStep === 'analysing'}
						since={startedAt}
					/>
				</div>
			{:else if phase === 'model'}
				<div class="min-w-0 flex-1">
					<LoadingProgress
						{locale}
						progress={engineState.status === 'loading' ? engineState.progress : 0}
						preparing={engineState.status === 'loading' && engineState.progress >= 1}
						step={`${steps - 1}/${steps}`}
						since={startedAt}
					/>
				</div>
			{:else}
				<span>
					<span class="icon icon-[mdi--loading] icon-align animate-spin"></span>
					{progress
						? _('Transcribing (part {0} of {1})…', Math.min(progress.done + 1, progress.total), progress.total)
						: _('Transcribing (preparing)…')}
					{steps > 1 ? `(${steps}/${steps})` : ''}
					<span class="ml-2 text-gray-500">
						<TaskTime {locale} progress={progress?.progress ?? 0} since={startedAt} />
						{#if speed}
							<span class="tabular-nums">· {speed}</span>
						{/if}
					</span>
				</span>
			{/if}
			<button type="button" class="btn btn-secondary text-sm" onclick={cancel}>{_('Cancel')}</button>
		</div>
	{/if}

	{#if errorMessage}
		<p class="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{errorMessage}</p>
	{/if}

	<!-- Shown from the first part being transcribed, gray for as long as it may grow -->
	{#if text || (running && progress)}
		<p class={['max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-100 p-3', running ? 'text-gray-500' : 'text-gray-900']}>{text || '…'}</p>
	{/if}

	{#if text}
		<div class="flex flex-wrap items-center gap-2">
			<button type="button" class="btn btn-secondary text-sm" onclick={copy}>
				<span class="icon icon-[mdi--content-copy]"></span>
				{copied ? _('Copied') : partial ? _('Copy partial text') : _('Copy')}
			</button>
			<button type="button" class="btn btn-secondary text-sm" onclick={download}>
				<span class="icon icon-[mdi--download]"></span>
				{partial ? _('Download partial text') : _('Download text')}
			</button>
			{#if cues.length > 0}
				{#each [ 'srt', 'vtt' ] as const as format (format)}
					<button type="button" class="btn btn-secondary text-sm" onclick={() => downloadSubtitles(format)}>
						<span class="icon icon-[mdi--subtitles-outline]"></span>
						{format.toUpperCase()}
					</button>
				{/each}
			{/if}
			{#if took !== null}
				<span class="ml-auto text-sm text-gray-500">
					<span class="icon icon-[mdi--timer-outline] icon-align"></span>
					{_('Transcribed in {0}', formatTimeSpan(took))}
					{speed ? `· ${speed}` : ''}
				</span>
			{/if}
		</div>
	{/if}
</div>
