export const SAMPLE_RATE = 16_000

/** Decodes a recording into the mono 16 kHz samples speech models expect */
export async function decodeAudio(blob: Blob): Promise<Float32Array>
{
	const context = new AudioContext({ sampleRate: SAMPLE_RATE })
	try
	{
		const audio = await context.decodeAudioData(await blob.arrayBuffer())
		// Mixed into the first channel, a long recording has no memory to spare for a copy
		const mono = audio.getChannelData(0)
		const channels = audio.numberOfChannels
		if (channels > 1)
		{
			const others = Array.from({ length: channels - 1 }, (_, index) => audio.getChannelData(index + 1))
			for (let i = 0; i < mono.length; i++)
			{
				let sum = mono[i]!
				for (const other of others)
				{
					sum += other[i]!
				}
				mono[i] = sum / channels
			}
		}
		return mono
	}
	finally
	{
		await context.close()
	}
}
