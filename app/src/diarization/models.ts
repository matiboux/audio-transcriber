import { AutoModel, AutoModelForAudioFrameClassification, AutoProcessor } from '@huggingface/transformers'
import type { ProgressCallback, Tensor } from '@huggingface/transformers'

import type { Backend } from '~/models/catalog'
import type { DiarizationModels } from './pipeline'

/** Finds speech and speaker changes, about 6 MB */
const SEGMENTATION = 'onnx-community/pyannote-segmentation-3.0'
/** Compares voices, about 27 MB */
const EMBEDDING = 'onnx-community/wespeaker-voxceleb-resnet34-LM'

/** Seconds spent in each part of the work, to know what is worth speeding up */
export interface DiarizationTimes
{
	speech: number
	/** Preparing the samples of each voice, always on the processor */
	features: number
	voices: number
}

/** `voiceDevice` runs the comparison of voices, the rest stays on the processor */
export async function loadDiarizationModels(
	voiceDevice: Backend,
	progress_callback?: (repo: number, info: Parameters<ProgressCallback>[0]) => void,
): Promise<DiarizationModels & { times: DiarizationTimes }>
{
	const options = (repo: number, device: Backend = 'wasm') => ({
		device,
		dtype: 'fp32' as const,
		...progress_callback && { progress_callback: (info: Parameters<ProgressCallback>[0]) => progress_callback(repo, info) },
	})
	const segmentation = await AutoModelForAudioFrameClassification.from_pretrained(SEGMENTATION, options(0))
	const embedding = await AutoModel.from_pretrained(EMBEDDING, options(1, voiceDevice))
	const processor = await AutoProcessor.from_pretrained(EMBEDDING)
	const segmentationProcessor = await AutoProcessor.from_pretrained(SEGMENTATION)

	const times: DiarizationTimes = { speech: 0, features: 0, voices: 0 }
	const timed = async <T>(name: keyof DiarizationTimes, task: () => Promise<T>) =>
	{
		const start = performance.now()
		const result = await task()
		times[name] += (performance.now() - start) / 1000
		return result
	}

	return {
		times,
		segment: window => timed('speech', async () =>
		{
			const { logits } = await segmentation(await segmentationProcessor(window)) as { logits: Tensor }
			return (logits.tolist()[0] as number[][]).map(scores => scores.indexOf(Math.max(...scores)))
		}),
		embed: async samples =>
		{
			const features = await timed('features', () => processor(samples))
			return timed('voices', async () =>
			{
				const output = await embedding(features) as Record<string, Tensor>
				return Float32Array.from((output.embeddings ?? output.last_hidden_state!).data as Float32Array)
			})
		},
	}
}
