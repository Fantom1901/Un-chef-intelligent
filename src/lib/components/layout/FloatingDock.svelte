<script lang="ts">
  import type { Snippet } from 'svelte';
  import { navigation } from '$lib/state/navigation.svelte';

  let {
    // context = '',
    children
  }: {
    context?: string;
    children: Snippet;
  } = $props();
</script>

{#if !navigation.keyboardOpen}
  <div class="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-3 sm:px-8 lg:px-10">
    <div class="flex min-w-0 flex-1 items-center gap-2">
      {@render children()}
    </div>
  </div>
{/if}