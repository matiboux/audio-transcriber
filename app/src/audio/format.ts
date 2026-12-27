export function formatSize(bytes: number): string
{
	const units = [ 'B', 'KB', 'MB', 'GB' ]
	let value = bytes
	let unit = 0
	while (value >= 1000 && unit < units.length - 1)
	{
		value /= 1000
		unit++
	}
	return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`
}

export function formatDuration(seconds: number): string
{
	const total = Math.max(0, Math.floor(seconds))
	const hours = Math.floor(total / 3600)
	const minutes = Math.floor((total % 3600) / 60)
	const parts = [ minutes, total % 60 ].map(part => String(part).padStart(2, '0'))
	return hours > 0 ? [ hours, ...parts ].join(':') : parts.join(':')
}

export function recordingFilename(kind: string, date: Date, mimeType: string): string
{
	const subtype = mimeType.split(';')[0]!.split('/')[1] || 'webm'
	const extension = subtype === 'mp4' ? 'm4a' : subtype
	const stamp = date.toISOString().replace('T', '_').replaceAll(':', '-').split('.')[0]
	return `${stamp}_${kind}_recording.${extension}`
}
