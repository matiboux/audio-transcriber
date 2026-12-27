<script lang="ts">
let { text, align = 'left' }: { text: string, align?: 'left' | 'right' } = $props()
</script>

<span class="group relative inline-flex">
	<!-- Focused on click because Safari does not do it, to open the tooltip on touch screens -->
	<button
		type="button"
		class="inline-flex cursor-help rounded-full text-gray-500 focus-visible:outline-2 focus-visible:outline-blue-600"
		aria-label={text}
		onclick={event => event.currentTarget.focus()}
	>
		<span class="icon icon-[mdi--information-outline] text-base"></span>
	</button>
	<span
		class={[
			'invisible absolute top-full z-10 mt-1 w-56 rounded-lg bg-gray-900 p-2 text-xs font-normal text-white shadow-lg',
			'group-focus-within:visible group-hover:visible',
			align === 'right' ? 'right-0' : 'left-0',
		]}
		aria-hidden="true"
	>
		{text}
	</span>
</span>
