export type Backend = 'webgpu' | 'wasm'
export type Dtype = 'fp32' | 'q4' | 'q8'

export interface Weights
{
	/** Precision of each ONNX file of the model, by file name */
	dtype: Readonly<Record<string, Dtype>>
	/** Weights stored beside the ONNX files, also needed to run the model */
	dataFiles?: readonly string[]
	/** Paths in the repository, for models not laid out as Transformers.js expects */
	files?: readonly string[]
	/** Approximate download */
	downloadMB: number
	/**
	 * Approximate memory needed to run the model. Measured in January 2027:
	 * - CPU: peak of the whole headless Chromium on Linux over a blank page,
	 *   on 28 s of speech.
	 * - WebGPU: the `?benchmark` panel in Chrome on Windows, peak GPU buffers
	 *   plus the highest page memory seen, which may not occur at the same time.
	 * Rounded to the nearest half GB. Values without a note were not measured.
	 */
	memoryGB: number
}

export interface License
{
	name: string
	/** Full text of the license */
	url: string
}

export interface SpeechModel
{
	id: string
	name: string
	family: 'Whisper' | 'Distil-Whisper' | 'Moonshine' | 'Parakeet' | 'Cohere' | 'TinyASR'
	/** Who trained the model, to credit them */
	author: string
	/** License of the model */
	license: License
	/** Hugging Face repository of the weights */
	repo: string
	/** Commit of the repository to use, instead of its latest */
	revision?: string
	/** Set for the models Transformers.js cannot run */
	runtime?: 'tinyasr'
	languages: 'multilingual' | 'english'
	/** Languages of a multilingual model, when it covers only a few */
	languageCodes?: readonly string[]
	/** Whether the model finds the spoken language by itself */
	detectsLanguage?: boolean
	/** Weights to use on each backend the model can run on */
	backends: Partial<Record<Backend, Weights>>
	/** Whether the model offers transcript modes and word timestamps */
	transcriptOptions?: boolean
	/** Whether the model times the phrases it writes, but not each word */
	segmentTimestamps?: boolean
	/** Ratings from 1 to 5, relative to the other models of the catalog */
	speed: number
	accuracy: number
	description: string
}

const apache = { name: 'Apache 2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0' }
const ccBy = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/legalcode' }
const mit = (repository: string) => ({ name: 'MIT', url: `https://github.com/${repository}/blob/main/LICENSE` })

const compact = { encoder_model: 'q8', decoder_model_merged: 'q8' } as const
const hybrid = { encoder_model: 'fp32', decoder_model_merged: 'q4' } as const
const quantized = { encoder_model: 'q4', decoder_model_merged: 'q4' } as const

const single = (type: Dtype) => ({ model: type })

/** Telegram's models come in packs of a few languages, each with the same two helpers */
const tinyAsr = (pack: string, downloadMB: number) => ({
	repo: 'TelegramMessenger/TinyASR',
	revision: '0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239',
	author: 'Telegram',
	license: { name: 'Apache 2.0', url: 'https://huggingface.co/TelegramMessenger/TinyASR/blob/0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239/LICENSE' },
	runtime: 'tinyasr',
	languages: 'multilingual',
	segmentTimestamps: true,
	backends: {
		wasm: {
			dtype: single('q4'),
			// In this order for the worker
			files: [ `models/${pack}.tzf.gz`, 'models/silero_vad.onnx.gz', 'models/tinypar.tpar.gz' ],
			downloadMB,
			// 0.2 GB, for each pack
			memoryGB: 0.5,
		},
	},
	speed: 5,
	accuracy: 3,
} as const)

export type Capability = 'timestamps' | 'language-detection' | 'clean-mode'

/** What the app can do with some models only */
export const capabilities: Record<Capability, { label: string, icon: string, has: (model: SpeechModel) => boolean }> = {
	'timestamps': {
		label: 'Timestamps',
		icon: 'icon-[mdi--clock-outline]',
		has: model => !!(model.transcriptOptions || model.segmentTimestamps),
	},
	'language-detection': {
		label: 'Language detection',
		icon: 'icon-[mdi--earth]',
		has: model => !!model.detectsLanguage,
	},
	'clean-mode': {
		label: 'Clean mode',
		icon: 'icon-[mdi--broom]',
		has: model => !!model.transcriptOptions,
	},
}

export const capabilityIds = Object.keys(capabilities) as Capability[]

/** Languages offered for the models not limited to a few */
export const commonLanguages = [ 'ar', 'de', 'en', 'es', 'fr', 'hi', 'it', 'ja', 'ko', 'nl', 'pl', 'pt', 'ru', 'tr', 'uk', 'zh' ]

const cohereLanguages = [ 'ar', 'de', 'el', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'nl', 'pl', 'pt', 'vi', 'zh' ]

export const speechModels = [
	{
		id: 'whisper-tiny',
		name: 'Whisper Tiny',
		family: 'Whisper',
		author: 'OpenAI',
		license: apache,
		repo: 'onnx-community/whisper-tiny',
		languages: 'multilingual',
		segmentTimestamps: true,
		backends: {
			// 60 s: 0.5 + 0.6 GB
			webgpu: { dtype: hybrid, downloadMB: 120, memoryGB: 1 },
			// 0.5-0.6 GB
			wasm: { dtype: compact, downloadMB: 41, memoryGB: 0.5 },
		},
		speed: 5,
		accuracy: 1,
		description: 'Fastest option, for quick drafts and modest devices.',
	},
	{
		id: 'whisper-base',
		name: 'Whisper Base',
		family: 'Whisper',
		author: 'OpenAI',
		license: apache,
		repo: 'onnx-community/whisper-base',
		languages: 'multilingual',
		segmentTimestamps: true,
		backends: {
			// 60 s: 0.8 + 0.9 GB
			webgpu: { dtype: hybrid, downloadMB: 206, memoryGB: 1.5 },
			// 0.7-0.8 GB
			wasm: { dtype: compact, downloadMB: 77, memoryGB: 1 },
		},
		speed: 4,
		accuracy: 2,
		description: 'Good balance for most devices.',
	},
	{
		id: 'whisper-small',
		name: 'Whisper Small',
		family: 'Whisper',
		author: 'OpenAI',
		license: apache,
		repo: 'onnx-community/whisper-small',
		languages: 'multilingual',
		segmentTimestamps: true,
		backends: {
			// 60 s: 1.4 + 1.2 GB
			webgpu: { dtype: hybrid, downloadMB: 586, memoryGB: 2.5 },
			// 1.4 GB
			wasm: { dtype: compact, downloadMB: 249, memoryGB: 1.5 },
		},
		speed: 3,
		accuracy: 3,
		description: 'Noticeably more accurate, needs a recent computer.',
	},
	{
		id: 'whisper-large-v3-turbo',
		name: 'Whisper Large v3 Turbo',
		family: 'Whisper',
		author: 'OpenAI',
		license: mit('openai/whisper'),
		repo: 'onnx-community/whisper-large-v3-turbo',
		languages: 'multilingual',
		segmentTimestamps: true,
		backends: {
			// 60 s: 1.9 + 5.0 GB
			webgpu: { dtype: quantized, downloadMB: 759, memoryGB: 7 },
		},
		speed: 2,
		accuracy: 5,
		description: 'Most accurate, for powerful computers with a graphics card.',
	},
	{
		id: 'moonshine-base',
		name: 'Moonshine Base',
		family: 'Moonshine',
		author: 'Useful Sensors',
		license: mit('moonshine-ai/moonshine'),
		repo: 'onnx-community/moonshine-base-ONNX',
		languages: 'english',
		backends: {
			// 0.6-0.8 GB. Page memory alone, on Windows: 0.3 GB
			wasm: { dtype: compact, downloadMB: 63, memoryGB: 1 },
		},
		speed: 5,
		accuracy: 3,
		description: 'Small and quick, English speech only.',
	},
	{
		id: 'distil-whisper-small-en',
		name: 'Distil-Whisper Small',
		family: 'Distil-Whisper',
		author: 'Hugging Face',
		license: mit('huggingface/distil-whisper'),
		repo: 'onnx-community/distil-small.en',
		languages: 'english',
		backends: {
			// 60 s: 1.3 + 1.2 GB
			webgpu: { dtype: hybrid, downloadMB: 538, memoryGB: 2.5 },
			// 1.0-1.1 GB
			wasm: { dtype: compact, downloadMB: 172, memoryGB: 1 },
		},
		speed: 4,
		accuracy: 3,
		description: 'A lighter Whisper Small, English speech only.',
	},
	{
		id: 'distil-whisper-large-v3.5',
		name: 'Distil-Whisper Large v3.5',
		family: 'Distil-Whisper',
		author: 'Hugging Face',
		license: mit('huggingface/distil-whisper'),
		repo: 'onnx-community/distil-large-v3.5-ONNX',
		languages: 'english',
		backends: {
			// 60 s: 1.7 + 2.2 GB
			webgpu: { dtype: quantized, downloadMB: 726, memoryGB: 4 },
		},
		speed: 3,
		accuracy: 4,
		description: 'Near Large accuracy for English, at a higher speed.',
	},
	{
		id: 'moonshine-tiny',
		name: 'Moonshine Tiny',
		family: 'Moonshine',
		author: 'Useful Sensors',
		license: mit('moonshine-ai/moonshine'),
		repo: 'onnx-community/moonshine-tiny-ONNX',
		languages: 'english',
		backends: {
			// 0.6 GB. Page memory alone, on Windows: 0.2 GB
			wasm: { dtype: compact, downloadMB: 28, memoryGB: 0.5 },
		},
		speed: 5,
		accuracy: 2,
		description: 'The smallest download, English speech only.',
	},
	{
		id: 'parakeet-ctc-0.6b',
		name: 'Parakeet CTC 0.6B',
		family: 'Parakeet',
		author: 'NVIDIA',
		license: ccBy,
		repo: 'onnx-community/parakeet-ctc-0.6b-ONNX',
		languages: 'english',
		backends: {
			// 60 s: 0.9 + 0.6 GB
			webgpu: { dtype: single('q4'), dataFiles: [ 'model_q4.onnx_data' ], downloadMB: 643, memoryGB: 1.5 },
			// 1.6-1.8 GB
			wasm: { dtype: single('q8'), dataFiles: [ 'model_quantized.onnx_data' ], downloadMB: 612, memoryGB: 2 },
		},
		speed: 4,
		accuracy: 4,
		description: 'Fast on English, in lowercase without punctuation.',
	},
	{
		id: 'cohere-transcribe-2-nano',
		name: 'Cohere Transcribe 2 Nano',
		family: 'Cohere',
		author: 'Cohere',
		license: apache,
		repo: 'onnx-community/cohere-transcribe-2.0-nano-ONNX',
		languages: 'multilingual',
		languageCodes: cohereLanguages,
		detectsLanguage: true,
		transcriptOptions: true,
		backends: {
			// 60-300 s: 0.9 + 0.6 GB
			webgpu: { dtype: quantized, dataFiles: [ 'encoder_model_q4.onnx_data', 'decoder_model_merged_q4.onnx_data' ], downloadMB: 544, memoryGB: 1.5 },
			// 1.5-1.8 GB
			wasm: { dtype: quantized, dataFiles: [ 'encoder_model_q4.onnx_data', 'decoder_model_merged_q4.onnx_data' ], downloadMB: 544, memoryGB: 1.5 },
		},
		speed: 3,
		accuracy: 4,
		description: 'Accurate in 14 languages, in a mid-sized download.',
	},
	{
		id: 'cohere-transcribe-2',
		name: 'Cohere Transcribe 2',
		family: 'Cohere',
		author: 'Cohere',
		license: apache,
		repo: 'onnx-community/cohere-transcribe-2.0-ONNX',
		languages: 'multilingual',
		languageCodes: cohereLanguages,
		detectsLanguage: true,
		transcriptOptions: true,
		backends: {
			// 60-300 s: 2.5 + 2.2 GB
			webgpu: { dtype: quantized, dataFiles: [ 'encoder_model_q4.onnx_data', 'encoder_model_q4.onnx_data_1', 'decoder_model_merged_q4.onnx_data' ], downloadMB: 2286, memoryGB: 5 },
		},
		speed: 1,
		accuracy: 5,
		description: 'Very large and accurate, in 14 languages.',
	},
	{
		id: 'tinyasr-en-ru-uk',
		name: 'TinyASR EN·RU·UK',
		family: 'TinyASR',
		...tinyAsr('en-ru-uk', 36),
		languageCodes: [ 'en', 'ru', 'uk' ],
		description: 'Tiny and very fast, in English, Russian and Ukrainian.',
	},
	{
		id: 'tinyasr-fr-de',
		name: 'TinyASR FR·DE',
		family: 'TinyASR',
		...tinyAsr('fr-de', 35),
		languageCodes: [ 'fr', 'de' ],
		description: 'Tiny and very fast, in French and German.',
	},
	{
		id: 'tinyasr-es-it-pt',
		name: 'TinyASR ES·IT·PT',
		family: 'TinyASR',
		...tinyAsr('en-es-it-pt', 35),
		languageCodes: [ 'es', 'it', 'pt' ],
		description: 'Tiny and very fast, in Spanish, Italian and Portuguese.',
	},
] as const satisfies readonly SpeechModel[]

export type SpeechModelId = typeof speechModels[number]['id']

/**
 * Language to transcribe in, from the user's choice if any.
 * `null` leaves it to the model: it only knows one, or detects it.
 */
export function resolveLanguage(model: SpeechModel, chosen: string, pageLocale = 'en'): string | null
{
	if (model.languages === 'english')
	{
		return null
	}
	if (model.detectsLanguage)
	{
		return model.languageCodes?.includes(chosen) ?? true ? chosen || null : null
	}

	return [ chosen, pageLocale, 'en' ].find(code => code && (model.languageCodes?.includes(code) ?? true))
		?? model.languageCodes![0]!
}

export const modelFamilies = [ ...new Set(speechModels.map(model => model.family)) ]
