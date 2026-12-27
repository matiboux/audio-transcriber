<script lang="ts">
import { i18nFactory } from '~/i18n'

/** `progress` goes from 0 to 1 */
let { locale, progress }: { locale?: string | undefined, progress: number } = $props()

const _ = $derived(i18nFactory(locale))
const percent = $derived(Math.round(progress * 100))
</script>

<div class="flex flex-col gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
	<p class="flex items-center justify-between gap-2">
		<span class="flex items-center gap-2">
			<span class="icon icon-[mdi--loading] animate-spin"></span>
			{_('Loading model…')}
		</span>
		<span class="font-semibold tabular-nums">{percent}%</span>
	</p>
	<div
		class="h-2 overflow-hidden rounded-full bg-blue-200"
		role="progressbar"
		aria-label={_('Loading model…')}
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={percent}
	>
		<div class="h-full rounded-full bg-blue-600 transition-[width] duration-300" style={`width: ${percent}%`}></div>
	</div>
</div>
