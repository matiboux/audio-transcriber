<script lang="ts">
import { formatDuration } from '~/audio/format'
import { i18nFactory } from '~/i18n'

interface Props
{
	locale?: string | undefined
	src: string
	/** Called once the length is known, in seconds */
	onDuration?: (seconds: number) => void
}

let { locale, src, onDuration }: Props = $props()

const _ = $derived(i18nFactory(locale))

let audio: HTMLAudioElement
let paused = $state(true)
let muted = $state(false)
// Half volume, so a loud recording does not hurt
let volume = $state(0.5)
let time = $state(0)
let duration = $state(0)
let probing = false

const heard = $derived(muted ? 0 : volume)
const filled = $derived(duration > 0 ? Math.min(100, (time / duration) * 100) : 0)

function onLoadedMetadata()
{
	if (Number.isFinite(audio.duration))
	{
		duration = audio.duration
		onDuration?.(duration)
		return
	}

	// Browser recordings do not store their length, seeking past the end reveals it
	probing = true
	audio.currentTime = 1e101
}

function onDurationChange()
{
	if (!Number.isFinite(audio.duration))
	{
		return
	}

	duration = audio.duration
	onDuration?.(duration)
	if (probing)
	{
		probing = false
		audio.currentTime = 0
	}
}

function toggle()
{
	if (audio.paused)
	{
		audio.play().catch(error => console.error(error))
	}
	else
	{
		audio.pause()
	}
}

function setVolume(event: Event & { currentTarget: HTMLInputElement })
{
	volume = Number(event.currentTarget.value)
	// Moving the slider is asking to hear something
	muted = false
}

function seek(event: Event & { currentTarget: HTMLInputElement })
{
	time = Number(event.currentTarget.value)
	audio.currentTime = time
}
</script>

<audio
	bind:this={audio}
	{src}
	{muted}
	bind:volume
	preload="metadata"
	onloadedmetadata={onLoadedMetadata}
	ondurationchange={onDurationChange}
	ontimeupdate={() => time = probing ? 0 : audio.currentTime}
	onplay={() => paused = false}
	onpause={() => paused = true}
></audio>

<!-- Too narrow for one line, the time line goes below play and volume -->
<div class="@container">
	<div class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-gray-100 px-3 py-2">
		<!-- A short button with its name on the narrow layout, a round one otherwise -->
		<button type="button" class="btn btn-primary h-7 shrink-0 rounded-full px-3 py-0 text-sm @md:size-9 @md:p-0" onclick={toggle}>
			<span class={['icon text-lg @md:text-xl', paused ? 'icon-[mdi--play]' : 'icon-[mdi--pause]']}></span>
			<span class="@md:sr-only">{paused ? _('Play') : _('Pause')}</span>
		</button>
		<div class="order-last flex w-full items-center gap-3 @md:order-none @md:w-auto @md:flex-1">
			<input
				type="range"
				class="seek min-w-0 flex-1"
				style={`--filled: ${filled}%`}
				min="0"
				max={duration || 1}
				step="any"
				value={time}
				disabled={duration === 0}
				aria-label={_('Playback position')}
				aria-valuetext={formatDuration(time)}
				oninput={seek}
			/>
			<span class="shrink-0 text-xs tabular-nums text-gray-600">{formatDuration(time)} / {formatDuration(duration)}</span>
		</div>
		<div class="ml-auto flex shrink-0 items-center gap-1">
			<button type="button" class="btn shrink-0 px-1.5 text-gray-600 enabled:hover:bg-gray-200" aria-label={_('Mute')} aria-pressed={muted} onclick={() => muted = !muted}>
				<span class={['icon text-lg', muted ? 'icon-[mdi--volume-off]' : 'icon-[mdi--volume-high]']}></span>
			</button>
			<input
				type="range"
				class="seek w-20"
				style={`--filled: ${heard * 100}%`}
				min="0"
				max="1"
				step="0.05"
				value={heard}
				aria-label={_('Volume')}
				aria-valuetext={`${Math.round(heard * 100)}%`}
				oninput={setVolume}
			/>
		</div>
	</div>
</div>

<style lang="scss">
@reference "#tailwind.css";

.seek {
	@apply h-4 cursor-pointer appearance-none bg-transparent disabled:cursor-default;

	// Each engine styles its own parts, one rule per selector or it is dropped
	&::-webkit-slider-runnable-track {
		@apply h-1.5 rounded-full;
		background: linear-gradient(to right, var(--color-blue-600) var(--filled), var(--color-gray-300) var(--filled));
	}
	&::-webkit-slider-thumb {
		@apply size-3.5 appearance-none rounded-full bg-blue-600;
		margin-top: -4px;
	}
	&::-moz-range-track {
		@apply h-1.5 rounded-full bg-gray-300;
	}
	&::-moz-range-progress {
		@apply h-1.5 rounded-full bg-blue-600;
	}
	&::-moz-range-thumb {
		@apply size-3.5 rounded-full border-0 bg-blue-600;
	}
}
</style>
