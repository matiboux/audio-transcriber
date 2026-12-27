export function cosineDistance(a: Float32Array, b: Float32Array): number
{
	let dot = 0
	let squaredA = 0
	let squaredB = 0
	for (let i = 0; i < a.length; i++)
	{
		dot += a[i]! * b[i]!
		squaredA += a[i]! ** 2
		squaredB += b[i]! ** 2
	}
	return 1 - dot / (Math.sqrt(squaredA * squaredB) || 1)
}

/**
 * Groups voices by average-linkage agglomerative clustering.
 * Stops at `count` groups when set, else when the closest groups are farther than `threshold`.
 * Returns the group of each embedding.
 */
export function clusterEmbeddings(embeddings: readonly Float32Array[], count = 0, threshold = 0.7): number[]
{
	const distances = embeddings.map(a => embeddings.map(b => cosineDistance(a, b)))
	const groups = embeddings.map((_, index) => [ index ])

	while (groups.length > Math.max(1, count))
	{
		let best = { distance: Number.POSITIVE_INFINITY, first: 0, second: 1 }
		for (let first = 0; first < groups.length; first++)
		{
			for (let second = first + 1; second < groups.length; second++)
			{
				let sum = 0
				for (const i of groups[first]!)
				{
					for (const j of groups[second]!)
					{
						sum += distances[i]![j]!
					}
				}
				const distance = sum / (groups[first]!.length * groups[second]!.length)
				if (distance < best.distance)
				{
					best = { distance, first, second }
				}
			}
		}
		if (!count && best.distance > threshold)
		{
			break
		}
		groups[best.first]!.push(...groups[best.second]!)
		groups.splice(best.second, 1)
	}

	const labels = new Array<number>(embeddings.length)
	for (const [ label, group ] of groups.entries())
	{
		for (const index of group)
		{
			labels[index] = label
		}
	}
	return labels
}
