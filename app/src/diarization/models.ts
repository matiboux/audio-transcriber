import { AutoModel, AutoModelForAudioFrameClassification, AutoProcessor } from '@huggingface/transformers'
import type { ProgressCallback, Tensor } from '@huggingface/transformers'

import type { DiarizationModels } from './pipeline'

/** Finds speech and speaker changes, about 6 MB */
const SEGMENTATION = 'onnx-community/pyannote-segmentation-3.0'
/** Compares voices, about 27 MB */
const EMBEDDING = 'onnx-community/wespeaker-voxceleb-resnet34-LM'

export const DIARIZATION_MB = 33

export async function loadDiarizationModels(
	progress_callback?: (repo: number, info: Parameters<ProgressCallback>[0]) => void,
): Promise<DiarizationModels>
{
	const options = (repo: number) => ({
		device: 'wasm' as const,
		dtype: 'fp32' as const,
		...progress_callback && { progress_callback: (info: Parameters<ProgressCallback>[0]) => progress_callback(repo, info) },
	})
	const segmentation = await AutoModelForAudioFrameClassification.from_pretrained(SEGMENTATION, options(0))
	const embedding = await AutoModel.from_pretrained(EMBEDDING, options(1))
	const processor = await AutoProcessor.from_pretrained(EMBEDDING)
	const segmentationProcessor = await AutoProcessor.from_pretrained(SEGMENTATION)

	return {
		segment: async window =>
		{
			const { logits } = await segmentation(await segmentationProcessor(window)) as { logits: Tensor }
			return (logits.tolist()[0] as number[][]).map(scores => scores.indexOf(Math.max(...scores)))
		},
		embed: async samples =>
		{
			const output = await embedding(await processor(samples)) as Record<string, Tensor>
			return Float32Array.from((output.embeddings ?? output.last_hidden_state!).data as Float32Array)
		},
	}
}
