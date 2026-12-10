<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, description, icon }: { title: string; description?: string; icon?: Snippet } = $props();
</script>

<div class="animate-fade-in flex flex-col items-center justify-center gap-3 px-8 py-16 text-center">
  {#if icon}
    <div class="bg-accent-tint text-accent-primary flex size-16 items-center justify-center rounded-3xl">
      {@render icon()}
    </div>
  {/if}
  <h2 class="text-text-primary text-lg font-semibold">{title}</h2>
  {#if description}
    <p class="text-text-secondary max-w-xs text-sm leading-relaxed">{description}</p>
  {/if}
</div>
