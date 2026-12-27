<script lang="ts">
let { label, icon, value }: { label: string, icon: string, value: number } = $props()

const description = $derived(`${label}: ${value}/5`)
</script>

<!-- The text alternative is read by screen readers and shown on hover -->
<div class="flex items-center gap-1.5" role="img" aria-label={description} title={description}>
	<span class={['icon text-base', icon]}></span>
	<span class="flex gap-0.5">
		{#each [1, 2, 3, 4, 5] as step (step)}
			<span class={['h-1.5 w-3 rounded-full', step <= value ? 'bg-blue-600' : 'bg-gray-200']}></span>
		{/each}
	</span>
</div>
