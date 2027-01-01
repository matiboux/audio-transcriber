import type { DefaultLocale } from '~/i18n/types.d.ts'

export const localeKeys = [
	'Welcome!',
	// Index
	'Online audio transcription tool for recordings and meetings.',
	// Model catalog
	'Fastest option, for quick drafts and modest devices.',
	'Good balance for most devices.',
	'Noticeably more accurate, needs a recent computer.',
	'Most accurate, for powerful computers with a graphics card.',
	'Small and quick, English speech only.',
	// Model picker
	'English only',
	'Multilingual',
	'{0} download',
	'~{0} GB RAM',
	'Speed',
	'Accuracy',
	'Choose a model',
	'Close',
	'Selected',
	'Use this model',
	// Recorder
	'This browser cannot record audio. You can still upload a file.',
	'Could not access the microphone. Check the browser permissions.',
	'Screen sharing was cancelled or refused.',
	'No audio was shared. Enable audio sharing in the screen sharing dialog.',
	'Audio capture failed: {0}',
	'This file is not an audio file.',
	'A recording was interrupted before it was saved.',
	'Recover',
	'Discard',
	'This is a long recording. Transcribing it needs a lot of memory and may crash the page on this device.',
	'Microphone',
	'Screen audio',
	'Both',
	'Audio capture source',
	'Microphone Recording',
	'Screen Audio Recording',
	'Combined Audio Recording',
	'Uploaded file',
	'Transcription model',
	'Change model',
	'Audio input',
	'Also keep individual recordings',
	'Stop Capture',
	'Start Capture',
	'Waiting for permission…',
	'Upload Recording',
	'Input level',
	'or drop an audio file here',
	'Download',
	// Footer
	'Open source project',
	'See the source code on',
	'Built with',
	'served by',
	'Made with love by',
	'and',
	'Data privacy',
	'This website uses no cookies.',
	'Anonymized usage statistics (Umami) and error and performance reports (GlitchTip) help us improve it. They never include your audio or transcriptions.',
	// Compatibility
	'This browser cannot run models (WebAssembly is missing).',
	'Needs WebGPU, which this browser or device does not provide.',
	'Your device may not have enough memory.',
	'Probably too large for a phone or tablet.',
	'There may not be enough free space to download it.',
	'Will run on the processor, expect it to be slow.',
	'Device RAM unknown: compatibility is estimated.',
	// Model loading and transcription
	'Compatible',
	'Risky',
	'Unsupported',
	'Downloaded',
	'Load model',
	'Load anyway',
	'Cancel',
	'Unload',
	'Loading model…',
	'Model ready, running on the graphics card.',
	'Model ready, running on the processor.',
	'The model could not be loaded: {0}',
	'Spoken language',
	'Could not read this audio file.',
	'No speech was found.',
	'Transcription failed: {0}',
	'Transcribing (part {0} of {1})…',
	'Transcribing (preparing)…',
	'Transcribe',
	'Copied',
	'Copy',
	'Download text',
	// Model search
	'Search models',
	'Models found: {0}',
	'No model matches your search.',
	// Model family filter
	'Model family',
	// More models
	'A lighter Whisper Small, English speech only.',
	'Near Large accuracy for English, at a higher speed.',
	'The smallest download, English speech only.',
	'Fast on English, in lowercase without punctuation.',
	'Accurate in 14 languages, in a mid-sized download.',
	'Very large and accurate, in 14 languages.',
	'Tiny and very fast, in English, Russian and Ukrainian.',
	'Tiny and very fast, in French and German.',
	'Tiny and very fast, in Spanish, Italian and Portuguese.',
	'License: {0}',
	'Model by {0}, from {1} on Hugging Face',
	'Credits',
	'The license and source of each model are on its card.',
	'by {0}',
	'runs the models',
	'runs the TinyASR models',
	'finds who speaks when',
	'compares voices',
	'Very large model, needs a powerful computer.',
	// Model sorting
	'Score',
	'Download size',
	'RAM',
	'Sort by',
	'The score combines accuracy (50%), speed (25%), download size and RAM (12.5% each).',
	// Model filters
	'Filters',
	'Filters ({0})',
	'Language',
	'Any language',
	'Clear filters',
	// Downloaded models
	'Downloaded only',
	// Model grouping
	'Selected and downloaded first',
	// Compact grouping label
	'Downloaded first',
	// Delete downloads
	'Delete {0}? Using it again will download {1}.',
	'Delete download',
	// Automatic deletion
	'Downloads unused for {0} days are deleted.',
	// Feature options
	// Screen audio support
	'Transcription can be much slower in Firefox. A Chromium browser, such as Chrome or Edge, is recommended.',
	'Firefox does not share screen audio yet.',
	'Try anyway',
	'This browser cannot share the screen.',
	'This browser still does not share screen audio.',
	// Microphone errors
	'No microphone was found.',
	'The microphone is unavailable. Check that no other app is using it and that your system allows the browser to use it.',
	// Silent microphone
	'No sound from the microphone “{0}”. Check that it is not muted, or pick another one.',
	// Microphone picker
	'Default microphone',
	// Last recording
	'Last recording',
	'New recording',
	'Show the last recording',
	'This recording could not be saved in the browser. Download it before leaving the page.',
	// Language detection
	'Auto',
	// Model download
	'Download model',
	'Cancel download ({0}%)',
	'The download failed: {0}',
	// Privacy
	'Your audio and transcriptions are processed on your device and are never uploaded.',
	'Models are downloaded from Hugging Face, without sending it any audio or transcription.',
	'Your last recording, its transcript, your settings and the models are kept in this browser only.',
	'The model is downloaded once from Hugging Face.',
	// Audio player
	'Play',
	'Pause',
	'Playback position',
	'Mute',
	// Volume
	'Volume',
	// Transcript options
	'Mode',
	'Verbatim',
	'Clean',
	'Clean removes hesitations and repetitions.',
	'Timestamps',
	// Loaded indicator
	// Load beside transcribe
	'Load',
	// Capabilities
	'Capabilities',
	'Language detection',
	'Clean mode',
	// Model
	'Downloading model…',
	// Confirmation
	'Delete',
	// Diarization
	'Diarization',
	'Speakers',
	'Speaker {0}',
	'Identifying speakers…',
	// Saved speakers
	'Speakers already identified for this recording.',
	// Time
	'~{0} left',
	'Transcribed in {0}',
	// Partial transcript
	'Copy partial text',
	'Download partial text',
	// Storage
	'Storage: {0} used, {1} free',
	'The browser sets this limit, which can be lower than the free space on the disk.',
	// Preparing
	'Preparing model…',
	// Speaker models
	'Speaker models loaded on {0}.',
	'Speaker models downloaded.',
	'Diarization downloads two models ({0}).',
	// Funding
	'Support the project',
	'Audio Transcriber is free and runs on your device. If it helps you, consider supporting its development.',
	// Funding footer
	'Finding it useful?',
	// Funding link
	'!',
] as const satisfies DefaultLocale

export type DefaultLocaleConst = typeof localeKeys
