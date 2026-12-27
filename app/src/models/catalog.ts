export interface SpeechModel
{
	id: string
	name: string
	/** Hugging Face repository of the ONNX weights */
	repo: string
	languages: 'multilingual' | 'english'
	/** Approximate download, for the most compact weights */
	downloadMB: number
	/** Approximate memory needed to run the model */
	memoryGB: number
	/** Ratings from 1 to 5, relative to the other models of the catalog */
	speed: number
	accuracy: number
	description: string
}

export const speechModels = [
	{
		id: 'whisper-tiny',
		name: 'Whisper Tiny',
		repo: 'onnx-community/whisper-tiny',
		languages: 'multilingual',
		downloadMB: 41,
		memoryGB: 1,
		speed: 5,
		accuracy: 1,
		description: 'Fastest option, for quick drafts and modest devices.',
	},
	{
		id: 'whisper-base',
		name: 'Whisper Base',
		repo: 'onnx-community/whisper-base',
		languages: 'multilingual',
		downloadMB: 77,
		memoryGB: 1,
		speed: 4,
		accuracy: 2,
		description: 'Good balance for most devices.',
	},
	{
		id: 'whisper-small',
		name: 'Whisper Small',
		repo: 'onnx-community/whisper-small',
		languages: 'multilingual',
		downloadMB: 249,
		memoryGB: 2,
		speed: 3,
		accuracy: 3,
		description: 'Noticeably more accurate, needs a recent computer.',
	},
	{
		id: 'whisper-large-v3-turbo',
		name: 'Whisper Large v3 Turbo',
		repo: 'onnx-community/whisper-large-v3-turbo',
		languages: 'multilingual',
		downloadMB: 759,
		memoryGB: 6,
		speed: 2,
		accuracy: 5,
		description: 'Most accurate, for powerful computers with a graphics card.',
	},
	{
		id: 'moonshine-base',
		name: 'Moonshine Base',
		repo: 'onnx-community/moonshine-base-ONNX',
		languages: 'english',
		downloadMB: 63,
		memoryGB: 1,
		speed: 5,
		accuracy: 3,
		description: 'Small and quick, English speech only.',
	},
] as const satisfies readonly SpeechModel[]

export type SpeechModelId = typeof speechModels[number]['id']

export const defaultModelId: SpeechModelId = 'whisper-base'

export function getSpeechModel(id: string): typeof speechModels[number]
{
	return speechModels.find(model => model.id === id)
		?? speechModels.find(model => model.id === defaultModelId)!
}
