<script lang="ts">
import { onMount } from 'svelte'
import { persistentAtom } from '@nanostores/persistent'

import InputSelect from '~/components/InputSelect.svelte'

// Props
let userClass: string | undefined = undefined
let style: string | undefined = undefined
let locale: string | undefined = undefined
export {
	userClass as class,
	style,
	locale,
}

import { i18nFactory } from '~/i18n'
const _ = i18nFactory(locale as any)

// App state
const APP_STATES = {
	idle: 0,
	recording: 1,
	done: 2,
}
let appState: typeof APP_STATES[keyof typeof APP_STATES] = APP_STATES.idle

// State types
const sourceTypes = {
	microphone: 'Microphone',
	screen_audio: 'Screen Audio',
	both: 'Both',
}
type SourceType = keyof typeof sourceTypes
type CombinedRecordingType = boolean
type IndividualRecordingType = boolean
type TranscriptionType = boolean
type DiarizationType = boolean

// State input data
const selectedSource = persistentAtom<SourceType>('selectedSource', 'both' satisfies SourceType)
let combinedRecording: CombinedRecordingType = true
let individualRecordings: IndividualRecordingType = false
let transcription: TranscriptionType = true
let diarization: DiarizationType = false

// State output data
let microphoneRecorder: MediaRecorder | null = null
let microphoneChunks: Blob[] = []
let microphoneChunksSize = 0
let screenAudioRecorder: MediaRecorder | null = null
let screenAudioChunks: Blob[] = []
let screenAudioChunksSize = 0
let combinedRecorder: MediaRecorder | null = null
let combinedChunks: Blob[] = []
let combinedChunksSize = 0
let recordingDate: Date | null = null

let logMessage: string | null = null
let errorMessage: string | null = null

const RECORDING_TIMESLICE_MS = 500

onMount(() =>
{
	// ...
})

function appLog(message: string)
{
	logMessage = message
	console.log(message)
}

function appError(message: string)
{
	errorMessage = message
	console.error(message)
}

function resetState()
{
	appState = APP_STATES.idle

	microphoneRecorder?.stop()
	microphoneRecorder = null
	microphoneChunks = []
	microphoneChunksSize = 0

	screenAudioRecorder?.stop()
	screenAudioRecorder = null
	screenAudioChunks = []
	screenAudioChunksSize = 0

	combinedRecorder?.stop()
	combinedRecorder = null
	combinedChunks = []
	combinedChunksSize = 0

	recordingDate = null
}

function startCapture()
{
	resetState()

	if ($selectedSource === 'microphone')
	{		navigator.mediaDevices.getUserMedia({ audio: true })
		.then(microphoneStream => {
			microphoneRecorder = new MediaRecorder(microphoneStream)
			microphoneChunks = []
			microphoneChunksSize = 0
			microphoneRecorder.ondataavailable = e => {
				microphoneChunks.push(e.data)
				microphoneChunksSize += e.data.size
			}
			microphoneRecorder.start(RECORDING_TIMESLICE_MS)
			appLog('Microphone audio capture started.')
			appState = APP_STATES.recording
		})
		.catch(err => {
			appError(`Error: ${err.message}`)
		})
	}
	else if ($selectedSource === 'screen_audio')
	{
		navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
		.then(screenAudioStream => {
			screenAudioRecorder = new MediaRecorder(screenAudioStream)
			screenAudioChunks = []
			screenAudioChunksSize = 0
			screenAudioRecorder.ondataavailable = e => {
				screenAudioChunks.push(e.data)
				screenAudioChunksSize += e.data.size
			}
			screenAudioRecorder.start(RECORDING_TIMESLICE_MS)
			appLog('Screen audio capture started.')
			appState = APP_STATES.recording
		})
		.catch(err => {
			appError(`Error: ${err.message}`)
		})
	}
	else if ($selectedSource === 'both')
	{
		Promise.all([
			navigator.mediaDevices.getUserMedia({ audio: true }),
			navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
		])
		.then(([microphoneStream, screenAudioStream]) => {
			const audioContext = new AudioContext()
			const microphoneAudio = audioContext.createMediaStreamSource(microphoneStream)
			const screenAudio = audioContext.createMediaStreamSource(screenAudioStream)
			const combinedAudio = audioContext.createMediaStreamDestination()

			microphoneAudio.connect(combinedAudio)
			screenAudio.connect(combinedAudio)

			if (individualRecordings)
			{
				microphoneRecorder = new MediaRecorder(microphoneStream)
				microphoneChunks = []
				microphoneChunksSize = 0
				microphoneRecorder.ondataavailable = e => {
					microphoneChunks.push(e.data)
					microphoneChunksSize += e.data.size
				}
				microphoneRecorder.start(RECORDING_TIMESLICE_MS)

				screenAudioRecorder = new MediaRecorder(screenAudioStream)
				screenAudioChunks = []
				screenAudioChunksSize = 0
				screenAudioRecorder.ondataavailable = e => {
					screenAudioChunks.push(e.data)
					screenAudioChunksSize += e.data.size
				}
				screenAudioRecorder.start(RECORDING_TIMESLICE_MS)
			}

			combinedRecorder = new MediaRecorder(combinedAudio.stream)
			combinedChunks = []
			combinedChunksSize = 0
			combinedRecorder.ondataavailable = e => {
				combinedChunks.push(e.data)
				combinedChunksSize += e.data.size
			}
			combinedRecorder.start(RECORDING_TIMESLICE_MS)
			appLog('Combined audio capture started.')
			appState = APP_STATES.recording
		})
		.catch(err => {
			appError(`Error: ${err.message}`)
		})
	}
}

function stopCapture()
{
	if (errorMessage || appState !== APP_STATES.recording)
	{
		return
	}

	microphoneRecorder?.stop()
	screenAudioRecorder?.stop()
	combinedRecorder?.stop()
	recordingDate = new Date()
	appLog('Audio capture done.')
	appState = APP_STATES.done
}

function sizeToString(size: number)
{
	if (size < 1024)
	{
		return `${size} B`
	}

	if (size < 1024 * 1024)
	{
		return `${(size / 1024).toFixed(2)} KiB`
	}

	if (size < 1024 * 1024 * 1024)
	{
		return `${(size / 1024 / 1024).toFixed(2)} MiB`
	}

	return `${(size / 1024 / 1024 / 1024).toFixed(2)} GiB`
}

function downloadRecording(chunks: Blob[], basename: string)
{
	if (chunks.length <= 0)
	{
		appLog('No recording available to download.')
		return
	}

	const blob = new Blob(chunks, { type: 'audio/webm' })
	const url = URL.createObjectURL(blob)
	const a = document.createElement('a')
	a.href = url
	a.download = `${basename}.webm`
	a.click()
	appLog(`Downloaded recording (${sizeToString(blob.size)}).`)
}

function basenameWithDate(basename: string)
{
	if (!recordingDate)
	{
		return basename
	}

	const dateStr = recordingDate.toISOString().replace(/T/, '_').replace(/:/g, '-').split('.')[0]
	return `${dateStr}_${basename}`
}

function downloadMicrophoneRecording()
{
	downloadRecording(microphoneChunks, basenameWithDate('microphone_recording'))
}

function downloadScreenAudioRecording()
{
	downloadRecording(screenAudioChunks, basenameWithDate('screen_audio_recording'))
}

function downloadCombinedRecording()
{
	downloadRecording(combinedChunks, basenameWithDate('combined_audio_recording'))
}
</script>

<div>
	<!-- Two columns for input & output -->
	<div class="grid grid-cols-2 gap-4">

		<!-- Input type -->
		<div class="space-y-4 col-span-2 sm:col-auto">
			<div class="block space-y-2">
				<div class="text-gray-700">
					{_('Input type')}
				</div>
				<InputSelect
					options={sourceTypes}
					bind:selectedOption={$selectedSource}
				/>
			</div>
		</div>

		<!-- Output options -->
		<div class="space-y-4 col-span-2 sm:col-auto row-start-3 sm:row-start-auto">
			<div class="block space-y-2">
				<div class="text-gray-700">
					{_('Output options')}
				</div>

				<div class="flex flex-col space-y-2">
					<label class="inline-flex items-center">
						<input
							type="checkbox"
							class="form-checkbox text-indigo-600 h-4 w-4"
							bind:checked={combinedRecording}
							disabled
							on:change|preventDefault
						/>
						<span class="ml-2">{_('Combined recording')}</span>
					</label>
				</div>

				<div class="flex flex-col space-y-2">
					<label class="inline-flex items-center">
						<input
							type="checkbox"
							class="form-checkbox text-indigo-600 h-4 w-4"
							bind:checked={individualRecordings}
							disabled={$selectedSource !== 'both'}
							on:change|preventDefault
						/>
						<span class="ml-2">{_('Individual recording')}</span>
					</label>
				</div>

				<div class="flex flex-col space-y-2">
					<label class="inline-flex items-center">
						<input
							type="checkbox"
							class="form-checkbox text-indigo-600 h-4 w-4"
							bind:checked={transcription}
							on:change|preventDefault
						/>
						<span class="ml-2">{_('Transcription')}</span>
					</label>
				</div>

				<div class="flex flex-col space-y-2">
					<label class="inline-flex items-center">
						<input
							type="checkbox"
							class="form-checkbox text-indigo-600 h-4 w-4"
							bind:checked={diarization}
							disabled
							on:change|preventDefault
						/>
						<span class="ml-2">{_('Diarization (future feature)')}</span>
					</label>
				</div>

			</div>
		</div>

		<!-- Input value -->
		<div class="space-y-4 col-span-2">
			<div class="flex justify-start items-center gap-4">
				<div class="flex justify-start items-center gap-2">
					<button
						class={['btn', appState < APP_STATES.recording ? 'btn-primary' : 'btn-secondary'].join(' ')}
						on:click|preventDefault={startCapture}
					>
						{_('Start Capture')}
					</button>
					<button
						class={['btn', appState === APP_STATES.recording ? 'btn-primary' : 'btn-secondary'].join(' ')}
						on:click|preventDefault={stopCapture}
					>
						{_('Stop Capture')}
					</button>
					<button
						class="btn btn-secondary"
						on:click|preventDefault={resetState}
					>
						{_('Reset')}
					</button>
				</div>
				{#if appState >= APP_STATES.recording && appState <= APP_STATES.done}
					<div class="flex justify-start items-center gap-4">
						{#if microphoneRecorder !== null}
							<div class="text-sm text-gray-600">
								<span class="icon icon-[mdi--microphone] icon-align"></span>
								{sizeToString(microphoneChunksSize)}
							</div>
						{/if}
						{#if screenAudioRecorder !== null}
							<div class="text-sm text-gray-600">
								<span class="icon icon-[mdi--speaker] icon-align"></span>
								{sizeToString(screenAudioChunksSize)}
							</div>
						{/if}
						{#if combinedChunksSize !== null}
							<div class="text-sm text-gray-600">
								<span class="icon icon-[mdi--speakerphone] icon-align"></span>
								{sizeToString(combinedChunksSize)}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</div>

		<!-- Log Output -->
		<div class="col-span-2 flex flex-col gap-4">
			{#if logMessage}
				<div id="log" class="text-sm text-gray-600">
					{logMessage}
				</div>
			{/if}
			{#if errorMessage}
				<div id="error" class="text-sm text-red-600">
					{errorMessage}
				</div>
			{/if}
		</div>

		{#if appState === APP_STATES.done}
			<!-- Download Buttons -->
			<div class="space-y-4 col-span-2">
				<div class="flex justify-start items-center gap-2">
					{#if microphoneRecorder}
						<button class="btn btn-primary" on:click={downloadMicrophoneRecording}>
							<span class="icon icon-[mdi--download] icon-align"></span>
							{_('Microphone Recording')}
						</button>
					{/if}
					{#if screenAudioRecorder}
						<button class="btn btn-primary" on:click={downloadScreenAudioRecording}>
							<span class="icon icon-[mdi--download] icon-align"></span>
							{_('Screen Audio Recording')}
						</button>
					{/if}
					{#if combinedRecorder}
						<button class="btn btn-primary" on:click={downloadCombinedRecording}>
							<span class="icon icon-[mdi--download] icon-align"></span>
							{_('Combined Audio Recording')}
						</button>
					{/if}
				</div>
			</div>
		{/if}

	</div>

</div>

<style lang="scss">
@reference "#tailwind.css";

.btn {
	@apply
		bg-gray-400
		enabled:hover:bg-gray-500
		disabled:bg-gray-300
		px-4
		py-2
		text-white
		font-semibold
		rounded-md
		disabled:cursor-not-allowed
		;

	&.btn-primary {
		@apply
			bg-blue-500
			enabled:hover:bg-blue-600
			disabled:bg-blue-300
			;
	}
}

textarea {
	@apply
		border
		border-gray-300
		;

	&.default {
		@apply text-gray-600
	}

	&.error {
		@apply border-red-600 text-red-600;
	}
}

</style>
