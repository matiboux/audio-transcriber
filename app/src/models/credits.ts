// What the app uses besides the speech models, which credit themselves in the catalog
import type { License } from './catalog'

interface Credit
{
	name: string
	author: string
	source: string
	license: License
	/** Translation key, what it is used for */
	role: string
}

const github = (repository: string, name: string) =>
	({ source: `https://github.com/${repository}`, license: { name, url: `https://github.com/${repository}/blob/main/LICENSE` } })

export const credits: readonly Credit[] = [
	{
		name: 'Transformers.js',
		author: 'Hugging Face',
		...github('huggingface/transformers.js', 'Apache 2.0'),
		role: 'runs the models',
	},
	{
		name: 'ONNX Runtime',
		author: 'Microsoft',
		...github('microsoft/onnxruntime', 'MIT'),
		role: 'runs the models',
	},
	{
		name: 'tinyasr',
		author: 'dkaraush',
		source: 'https://github.com/dkaraush/tinyasr',
		license: { name: 'GPL 3.0 or later', url: 'https://github.com/dkaraush/tinyasr/blob/39021c5372df3d311c9968583c60331e03ab097b/LICENSE' },
		role: 'runs the TinyASR models, downloaded from GitHub',
	},
	{
		name: 'pyannote segmentation 3.0',
		author: 'pyannote',
		source: 'https://huggingface.co/onnx-community/pyannote-segmentation-3.0',
		license: { name: 'MIT', url: 'https://huggingface.co/pyannote/segmentation-3.0/blob/main/LICENSE' },
		role: 'finds who speaks when',
	},
	{
		name: 'WeSpeaker ResNet34-LM',
		author: 'WeSpeaker',
		source: 'https://huggingface.co/onnx-community/wespeaker-voxceleb-resnet34-LM',
		license: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/legalcode' },
		role: 'compares voices',
	},
]
