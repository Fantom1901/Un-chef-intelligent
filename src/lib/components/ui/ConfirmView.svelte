<script lang="ts">
  import { fade } from 'svelte/transition';
  import TriangleAlert from 'lucide-svelte/icons/triangle-alert';
  import Button from './Button.svelte';
  import { confirm } from '$lib/state/confirm.svelte';
  import { impactFeedback } from '$lib/utils/haptics';

  function cancel() {
    impactFeedback('light');
    confirm.close();
  }

  function accept() {
    impactFeedback(confirm.options?.destructive ? 'medium' : 'light');
    confirm.accept();
  }
</script>

{#if confirm.options}
  <div
    class="bg-bg-canvas px-gutter absolute inset-0 z-50 flex flex-col"
    transition:fade={{ duration: 180 }}
  >
    <div class="pt-safe pb-safe mx-auto flex h-full w-full max-w-md flex-col">
      <div class="flex flex-1 flex-col justify-end pb-6">
        <div class="bg-accent-tint text-accent-primary mb-5 flex size-14 items-center justify-center rounded-3xl">
          <TriangleAlert size={28} />
        </div>
        <h1 class="text-text-primary text-[30px] leading-[1.1] font-bold tracking-[-0.02em] text-balance">
          {confirm.options.title}
        </h1>
        {#if confirm.options.description}
          <p class="text-text-secondary mt-3 text-[15px] leading-relaxed">{confirm.options.description}</p>
        {/if}
      </div>

      <div class="flex flex-col gap-2.5 pb-4">
        <Button
          variant={confirm.options.destructive ? 'danger' : 'primary'}
          class="w-full"
          onclick={accept}
        >
          {confirm.options.confirmLabel ?? 'Подтвердить'}
        </Button>
        <Button variant="secondary" class="w-full" onclick={cancel}>
          {confirm.options.cancelLabel ?? 'Отмена'}
        </Button>
      </div>
    </div>
  </div>
{/if}
