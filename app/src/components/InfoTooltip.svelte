<script lang="ts">
import type { Snippet } from 'svelte'

interface Props
{
	text: string
	/** Replaces the information icon as what opens the tooltip */
	children?: Snippet
	class?: string
	/** Side of the positioned ancestor to open on */
	align?: 'left' | 'right'
}

// The tooltip fits its text within the closest positioned ancestor, so it never overflows it
let { text, children, class: userClass = 'text-gray-500', align = 'left' }: Props = $props()
</script>

<span class="group inline-flex">
	<!-- Focused on click because Safari does not do it, to open the tooltip on touch screens -->
	<button
		type="button"
		class={['inline-flex cursor-help items-center gap-1 rounded-full focus-visible:outline-2 focus-visible:outline-blue-600', userClass]}
		aria-label={children ? undefined : text}
		onclick={event => event.currentTarget.focus()}
	>
		{#if children}
			{@render children()}
			<span class="sr-only">{text}</span>
		{:else}
			<span class="icon icon-[mdi--information-outline] text-base"></span>
		{/if}
	</button>
	<span
		class={[
			'invisible absolute inset-x-3 z-10 mt-5 w-fit max-w-72 rounded-lg bg-gray-900 p-2 text-xs font-normal text-white shadow-lg',
			'group-focus-within:visible group-hover:visible',
			align === 'right' && 'ml-auto',
		]}
		aria-hidden="true"
	>
		{text}
	</span>
</span>
