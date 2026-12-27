import { describe, expect, test } from 'vitest'

import { clusterEmbeddings } from '~/diarization/cluster'

const voices = [ [ 1, 0 ], [ 0.9, 0.1 ], [ 0, 1 ], [ 0.1, 0.9 ] ].map(values => Float32Array.from(values))

describe('voice clustering', () =>
{
	test('groups the close voices', () =>
	{
		expect(clusterEmbeddings(voices)).toEqual([ 0, 0, 1, 1 ])
	})

	test('finds the number of speakers asked for', () =>
	{
		expect(new Set(clusterEmbeddings(voices, 1)).size).toBe(1)
		expect(new Set(clusterEmbeddings(voices, 3)).size).toBe(3)
	})

	test('handles no voice and a single one', () =>
	{
		expect(clusterEmbeddings([])).toEqual([])
		expect(clusterEmbeddings([ voices[0]! ], 2)).toEqual([ 0 ])
	})
})
