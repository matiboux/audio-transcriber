export type Backend = 'webgpu' | 'wasm'
export type Dtype = 'fp32' | 'q4' | 'q8'

export interface Weights
{
	dtype: { encoder_model: Dtype, decoder_model_merged: Dtype }
	/** Approximate download */
	downloadMB: number
}

export interface SpeechModel
{
	id: string
	name: string
	family: 'Whisper' | 'Moonshine'
	/** Hugging Face repository of the ONNX weights */
	repo: string
	languages: 'multilingual' | 'english'
	/** Weights to use on each backend the model can run on */
	backends: Partial<Record<Backend, Weights>>
	/** Approximate memory needed to run the model */
	memoryGB: number
	/** Ratings from 1 to 5, relative to the other models of the catalog */
	speed: number
	accuracy: number
	description: string
}

const compact = { encoder_model: 'q8', decoder_model_merged: 'q8' } as const
const hybrid = { encoder_model: 'fp32', decoder_model_merged: 'q4' } as const
const quantized = { encoder_model: 'q4', decoder_model_merged: 'q4' } as const

export const speechModels = [
	{
		id: 'whisper-tiny',
		name: 'Whisper Tiny',
		family: 'Whisper',
		repo: 'onnx-community/whisper-tiny',
		languages: 'multilingual',
		backends: {
			webgpu: { dtype: hybrid, downloadMB: 120 },
			wasm: { dtype: compact, downloadMB: 41 },
		},
		memoryGB: 1,
		speed: 5,
		accuracy: 1,
		description: 'Fastest option, for quick drafts and modest devices.',
	},
	{
		id: 'whisper-base',
		name: 'Whisper Base',
		family: 'Whisper',
		repo: 'onnx-community/whisper-base',
		languages: 'multilingual',
		backends: {
			webgpu: { dtype: hybrid, downloadMB: 206 },
			wasm: { dtype: compact, downloadMB: 77 },
		},
		memoryGB: 1,
		speed: 4,
		accuracy: 2,
		description: 'Good balance for most devices.',
	},
	{
		id: 'whisper-small',
		name: 'Whisper Small',
		family: 'Whisper',
		repo: 'onnx-community/whisper-small',
		languages: 'multilingual',
		backends: {
			webgpu: { dtype: hybrid, downloadMB: 586 },
			wasm: { dtype: compact, downloadMB: 249 },
		},
		memoryGB: 2,
		speed: 3,
		accuracy: 3,
		description: 'Noticeably more accurate, needs a recent computer.',
	},
	{
		id: 'whisper-large-v3-turbo',
		name: 'Whisper Large v3 Turbo',
		family: 'Whisper',
		repo: 'onnx-community/whisper-large-v3-turbo',
		languages: 'multilingual',
		backends: {
			webgpu: { dtype: quantized, downloadMB: 759 },
		},
		memoryGB: 6,
		speed: 2,
		accuracy: 5,
		description: 'Most accurate, for powerful computers with a graphics card.',
	},
	{
		id: 'moonshine-base',
		name: 'Moonshine Base',
		family: 'Moonshine',
		repo: 'onnx-community/moonshine-base-ONNX',
		languages: 'english',
		backends: {
			wasm: { dtype: compact, downloadMB: 63 },
		},
		memoryGB: 1,
		speed: 5,
		accuracy: 3,
		description: 'Small and quick, English speech only.',
	},
] as const satisfies readonly SpeechModel[]

export type SpeechModelId = typeof speechModels[number]['id']

export const defaultModelId: SpeechModelId = 'whisper-base'

export const modelFamilies = [ ...new Set(speechModels.map(model => model.family)) ]

export function getSpeechModel(id: string): typeof speechModels[number]
{
	return speechModels.find(model => model.id === id)
		?? speechModels.find(model => model.id === defaultModelId)!
}
