export const SAMPLE_RATE = 16_000

/** Decodes a recording into the mono 16 kHz samples speech models expect */
export async function decodeAudio(blob: Blob): Promise<Float32Array>
{
	const context = new AudioContext({ sampleRate: SAMPLE_RATE })
	try
	{
		const audio = await context.decodeAudioData(await blob.arrayBuffer())
		const mono = new Float32Array(audio.length)
		for (let channel = 0; channel < audio.numberOfChannels; channel++)
		{
			const data = audio.getChannelData(channel)
			for (let i = 0; i < mono.length; i++)
			{
				mono[i]! += data[i]! / audio.numberOfChannels
			}
		}
		return mono
	}
	finally
	{
		await context.close()
	}
}
