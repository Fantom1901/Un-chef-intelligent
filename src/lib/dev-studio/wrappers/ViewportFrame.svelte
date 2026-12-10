<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ViewportPreset } from '../studio.svelte';

  let {
    preset = 'full',
    simulateSafeArea = false,
    children
  }: {
    preset?: ViewportPreset;
    simulateSafeArea?: boolean;
    children: Snippet;
  } = $props();

  /** Размеры «устройства» (px). `full` тянется на всю доступную область. */
  const DEVICES: Record<Exclude<ViewportPreset, 'full'>, { w: number; h: number; label: string }> = {
    'mobile-sm': { w: 360, h: 640, label: '360 × 640' },
    'mobile-lg': { w: 414, h: 896, label: '414 × 896' },
    tablet: { w: 768, h: 1024, label: '768 × 1024' }
  };

  /** Симулированные системные отступы (px): статус-бар и home-indicator. */
  const SAFE_TOP = 28;
  const SAFE_BOTTOM = 20;

  const device = $derived(preset === 'full' ? null : DEVICES[preset]);
  const topInset = $derived(simulateSafeArea ? SAFE_TOP : 0);
  const bottomInset = $derived(simulateSafeArea ? SAFE_BOTTOM : 0);
</script>

<div class="flex h-full w-full items-center justify-center overflow-auto {device ? 'p-3' : 'p-0'}">
  <div
    class="viewport-frame relative overflow-hidden bg-bg-canvas {device
      ? 'rounded-[28px] border border-white/15 shadow-2xl'
      : ''}"
    style={device ? `width:${device.w}px; height:${device.h}px;` : 'width:100%; height:100%;'}
  >
    <!-- Симуляция чёлки / статус-бара -->
    {#if simulateSafeArea}
      <div
        class="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-center bg-black/55 text-[10px] font-semibold text-white/85"
        style="height:{topInset}px"
      >
        {device ? device.label : 'safe-area: top'}
      </div>
    {/if}

    <!-- Контент экрана заполняет рамку, а не окно браузера -->
    <div
      class="viewport-frame-content absolute inset-x-0 overflow-hidden"
      style="top:{topInset}px; bottom:{bottomInset}px"
    >
      {@render children()}
    </div>

    <!-- Симуляция home-indicator -->
    {#if simulateSafeArea}
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-center"
        style="height:{bottomInset}px"
      >
        <span class="h-1 w-28 rounded-full bg-white/70"></span>
      </div>
    {/if}
  </div>
</div>

<style>
  /*
    Превью рендерится внутри рамки, поэтому `h-dvh` из Screen.svelte должен
    тянуться на высоту рамки (100%), а не на высоту окна браузера.
  */
  .viewport-frame-content :global(.h-dvh) {
    height: 100% !important;
  }
</style>

