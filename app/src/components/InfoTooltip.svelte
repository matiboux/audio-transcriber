<script lang="ts">
// The tooltip takes the width of the closest positioned ancestor, so it never overflows it
let { text }: { text: string } = $props()
</script>

<span class="group inline-flex">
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
		class="invisible absolute inset-x-3 z-10 mt-5 rounded-lg bg-gray-900 p-2 text-xs font-normal text-white shadow-lg group-focus-within:visible group-hover:visible"
		aria-hidden="true"
	>
		{text}
	</span>
</span>
