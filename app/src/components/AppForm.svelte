<script lang="ts">
import { onMount } from 'svelte'
import { persistentAtom } from '@nanostores/persistent'

import InputRadio from '/src/components/InputRadio.svelte'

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
	speakers: 'Speakers (screen audio)',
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
let speakersRecorder: MediaRecorder | null = null
let speakersChunks: Blob[] = []
let speakersChunksSize = 0
let combinedRecorder: MediaRecorder | null = null
let combinedChunks: Blob[] = []
let combinedChunksSize = 0
let recordingDate: Date | null = null

let logMessage: string | null = null
let errorMessage: string | null = null

let inputFileElement: HTMLInputElement | null = null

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

	speakersRecorder?.stop()
	speakersRecorder = null
	speakersChunks = []
	speakersChunksSize = 0

	combinedRecorder?.stop()
	combinedRecorder = null
	combinedChunks = []
	combinedChunksSize = 0

	recordingDate = null

	logMessage = null
	errorMessage = null
}

function uploadRecording()
{
	if (!inputFileElement)
	{
		appError('File input element not available.')
		return
	}

	appLog('Opening file picker for audio recording upload...')
	inputFileElement.value = ''
	inputFileElement.click()
}

async function startCapture()
{
	resetState()

	let microphoneStream: MediaStream | null = null
	let speakersStream: MediaStream | null = null

	if ($selectedSource === 'microphone' || $selectedSource === 'both')
	{
		try
		{
			microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true })
		}
		catch (error)
		{
			appError(`Error accessing microphone: ${error instanceof Error ? error.message : String(error)}`)
			return
		}
	}

	if ($selectedSource === 'speakers' || $selectedSource === 'both')
	{
		try
		{
			speakersStream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
		}
		catch (error)
		{
			appError(`Error accessing screen audio: ${error instanceof Error ? error.message : String(error)}`)
			return
		}
	}

	if (microphoneStream && ($selectedSource !== 'both' || individualRecordings))
	{
		microphoneRecorder = new MediaRecorder(microphoneStream)
		microphoneChunks = []
		microphoneChunksSize = 0
		microphoneRecorder.ondataavailable = e => {
			microphoneChunks.push(e.data)
			microphoneChunksSize += e.data.size
		}
		microphoneRecorder.start(RECORDING_TIMESLICE_MS)
		appLog('Microphone audio capture started.')
	}

	if (speakersStream && ($selectedSource !== 'both' || individualRecordings))
	{
		const audioContext = new AudioContext()
		const speakersSource = audioContext.createMediaStreamSource(speakersStream)
		const speakersDestination = audioContext.createMediaStreamDestination()
		speakersSource.connect(speakersDestination)
		speakersRecorder = new MediaRecorder(speakersDestination.stream)
		speakersChunks = []
		speakersChunksSize = 0
		speakersRecorder.ondataavailable = e => {
			speakersChunks.push(e.data)
			speakersChunksSize += e.data.size
		}
		speakersRecorder.start(RECORDING_TIMESLICE_MS)
		appLog('Speakers audio capture started.')
	}

	if (microphoneStream && speakersStream && $selectedSource === 'both')
	{
		const audioContext = new AudioContext()
		const microphoneSource = audioContext.createMediaStreamSource(microphoneStream)
		const speakersSource = audioContext.createMediaStreamSource(speakersStream)
		const combinedDestination = audioContext.createMediaStreamDestination()
		microphoneSource.connect(combinedDestination)
		speakersSource.connect(combinedDestination)
		combinedRecorder = new MediaRecorder(combinedDestination.stream)
		combinedChunks = []
		combinedChunksSize = 0
		combinedRecorder.ondataavailable = e => {
			combinedChunks.push(e.data)
			combinedChunksSize += e.data.size
		}
		combinedRecorder.start(RECORDING_TIMESLICE_MS)
		appLog('Combined audio capture started.')
	}

	if (!microphoneRecorder && !speakersRecorder && !combinedRecorder)
	{
		appError('Error starting audio capture: No valid audio source selected or available.')
		return
	}

	appState = APP_STATES.recording
}

function stopCapture()
{
	if (errorMessage || appState !== APP_STATES.recording)
	{
		return
	}

	microphoneRecorder?.stop()
	speakersRecorder?.stop()
	combinedRecorder?.stop()
	recordingDate = new Date()
	appLog('Audio capture done.')
	appState = APP_STATES.done
}

function handleUpdoadedRecording(event: Event)
{
	const files = (event.currentTarget as HTMLInputElement | null)?.files
	const file = files?.[0]
	if (!file)
	{
		appError('No file selected for upload.')
		return
	}

	resetState()

	combinedChunks = [file]
	combinedChunksSize = file.size
	recordingDate = new Date(file.lastModified)
	appLog(`Audio recording uploaded (${sizeToString(file.size)}).`)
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

function downloadSpeakersRecording()
{
	downloadRecording(speakersChunks, basenameWithDate('speakers_recording'))
}

function downloadCombinedRecording()
{
	downloadRecording(combinedChunks, basenameWithDate('combined_recording'))
}
</script>

<div>
	<!-- Two columns for input & output -->
	<div class="grid grid-cols-2 gap-4">

		<!-- Input file -->
		<input
			type="file"
			accept="audio/*"
			class="hidden"
			bind:this={inputFileElement}
			on:change|preventDefault={handleUpdoadedRecording}
		/>

		<!-- Input type -->
		<div class="space-y-4 col-span-2 sm:col-auto">
			<div class="block space-y-2">
				<div class="text-gray-700">
					{_('Audio capture source')}
				</div>
				<InputRadio
					options={sourceTypes}
					disabled={appState >= APP_STATES.recording}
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
						<span class="ml-2">{_('Combined recording (when capturing)')}</span>
					</label>
				</div>

				<div class="flex flex-col space-y-2">
					<label class="inline-flex items-center">
						<input
							type="checkbox"
							class="form-checkbox text-indigo-600 h-4 w-4"
							bind:checked={individualRecordings}
							disabled={appState >= APP_STATES.recording || $selectedSource !== 'both'}
							on:change|preventDefault
						/>
						<span class="ml-2">{_('Individual recordings (when capturing)')}</span>
					</label>
				</div>

				<div class="flex flex-col space-y-2">
					<label class="inline-flex items-center">
						<input
							type="checkbox"
							class="form-checkbox text-indigo-600 h-4 w-4"
							bind:checked={transcription}
							disabled={appState >= APP_STATES.recording}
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
				{#if appState < APP_STATES.recording}
					<button
						class="btn btn-primary"
						on:click|preventDefault={uploadRecording}
					>
						<span class="icon icon-[mdi--upload] icon-align"></span>
						{_('Upload Recording')}
					</button>
				{/if}
				<div class="flex justify-start items-center gap-2">
					{#if appState < APP_STATES.recording}
						<button
							class="btn btn-primary"
							on:click|preventDefault={startCapture}
						>
							<span class="icon icon-[mdi--record] icon-align"></span>
							{_('Start Capture')}
						</button>
					{:else if appState === APP_STATES.recording}
						<button
							class="btn btn-danger"
							on:click|preventDefault={stopCapture}
						>
							<span class="icon icon-[mdi--stop] icon-align"></span>
							{_('Stop Capture')}
						</button>
					{/if}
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
						{#if speakersRecorder !== null}
							<div class="text-sm text-gray-600">
								<span class="icon icon-[mdi--speaker] icon-align"></span>
								{sizeToString(speakersChunksSize)}
							</div>
						{/if}
						{#if combinedRecorder !== null}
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
					<span class="icon icon-[mdi--information] icon-align"></span>
					{logMessage}
				</div>
			{/if}
			{#if errorMessage}
				<div id="error" class="text-sm text-red-600">
					<span class="icon icon-[mdi--alert] icon-align"></span>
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
					{#if speakersRecorder}
						<button class="btn btn-primary" on:click={downloadSpeakersRecording}>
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

	&.btn-danger {
		@apply
			bg-red-600
			enabled:hover:bg-red-700
			disabled:bg-red-300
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
