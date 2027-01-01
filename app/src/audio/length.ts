import type { DeviceInfo } from '~/models/compatibility'

const MOBILE_SECONDS = 60 * 60
const DESKTOP_SECONDS = 3 * 60 * 60

/**
 * Whether transcribing may run out of memory. The whole recording is decoded at once,
 * to about 230 MB for each hour and channel.
 */
export function isTooLong(seconds: number, device: DeviceInfo | null): boolean
{
	const limited = !!device && (device.mobile || (device.memoryGB !== null && device.memoryGB <= 4))
	return seconds > (limited ? MOBILE_SECONDS : DESKTOP_SECONDS)
}
