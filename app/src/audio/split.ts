/** How far back from the maximum length to look for a pause */
const SEARCH_SECONDS = 5
const FRAME_SECONDS = 0.1

/**
 * Cuts audio into segments a model can handle,
 * preferably at the quietest moment so words are not split in half.
 */
export function splitAudio(samples: Float32Array, sampleRate: number, maxSeconds = 28): Float32Array[]
{
	const maxLength = Math.floor(maxSeconds * sampleRate)
	const frame = Math.floor(FRAME_SECONDS * sampleRate)
	const segments: Float32Array[] = []

	let start = 0
	while (samples.length - start > maxLength)
	{
		const limit = start + maxLength
		let cut = limit
		let quietest = Number.POSITIVE_INFINITY
		for (let from = limit - SEARCH_SECONDS * sampleRate; from + frame <= limit; from += frame)
		{
			let energy = 0
			for (let i = from; i < from + frame; i++)
			{
				energy += samples[i]! ** 2
			}
			if (energy <= quietest)
			{
				quietest = energy
				cut = from + Math.floor(frame / 2)
			}
		}
		segments.push(samples.subarray(start, cut))
		start = cut
	}
	segments.push(samples.subarray(start))

	return segments
}
