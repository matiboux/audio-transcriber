<script lang="ts">
let { label, value }: { label: string, value: number } = $props()
</script>

<div class="flex items-center justify-between gap-2">
	<span>{label}</span>
	<span class="flex gap-0.5" role="img" aria-label={`${label}: ${value}/5`}>
		{#each [1, 2, 3, 4, 5] as step (step)}
			<span class={['h-1.5 w-3 rounded-full', step <= value ? 'bg-blue-600' : 'bg-gray-200']}></span>
		{/each}
	</span>
</div>
