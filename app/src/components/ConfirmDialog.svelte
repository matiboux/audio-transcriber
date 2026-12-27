<script lang="ts">
import { i18nFactory } from '~/i18n'

interface Props
{
	locale?: string | undefined
	/** Names the action on the button that goes through with it */
	confirmLabel: string
}

let { locale, confirmLabel }: Props = $props()

const _ = $derived(i18nFactory(locale))

let message = $state('')
let emphasis = $state('')
// Around the part of the question to set in bold
const parts = $derived(emphasis ? message.split(emphasis) : [ message ])
let action: () => void = () => {}
let dialog: HTMLDialogElement
let confirmButton: HTMLButtonElement

/** Opens over any dialog already open. Enter goes through with the action, Escape gives up. */
export function ask(question: string, onConfirm: () => void, bold = '')
{
	message = question
	emphasis = bold
	action = onConfirm
	dialog.showModal()
	confirmButton.focus()
}

function confirm()
{
	dialog.close()
	action()
}
</script>

<!-- The keyboard equivalent of a backdrop click is the native Escape key -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	class="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-gray-900/50"
	aria-labelledby="confirm-dialog-message"
	onclick={event => event.target === dialog && dialog.close()}
	onkeydown={event =>
		{
			// A key still held from opening the dialog must not confirm it
			if (event.key === 'Enter' && event.repeat)
			{
				event.preventDefault()
			}
		}}
>
	<div class="flex flex-col gap-4 p-4 sm:p-6">
		<p id="confirm-dialog-message" class="text-gray-900">
			{#each parts as part, index (index)}{#if index > 0}<strong class="font-semibold">{emphasis}</strong>{/if}{part}{/each}
		</p>
		<div class="flex justify-end gap-2">
			<button type="button" class="btn btn-secondary" onclick={() => dialog.close()}>
				{_('Cancel')}
			</button>
			<button type="button" class="btn btn-danger" bind:this={confirmButton} onclick={confirm}>
				{confirmLabel}
			</button>
		</div>
	</div>
</dialog>
