<script lang="ts" generics="T extends string">
  import { tick } from 'svelte';
  import { impactFeedback } from '$lib/utils/haptics';
  import { tapPulse } from '$lib/actions/tapPulse';

  /**
   * Универсальные фильтры-пилюли с перетекающим индикатором активной категории.
   *
   * Компонент не привязан к домену: принимает любой список `{ id, label }`
   * (тип `id` обобщён через generics). Используется и в `HomeView`
   * (категории продуктов), и в `AddProductView` (категории эмодзи) —
   * вёрстка и поведение скролла везде идентичны.
   */
  let {
    items,
    active,
    onSelect
  }: {
    items: { id: T; label: string }[];
    active: T;
    onSelect: (id: T) => void;
  } = $props();

  let track: HTMLDivElement | undefined = $state();
  let buttons: HTMLButtonElement[] = [];
  /**
   * Индикатор активной категории описывается реальными размерами чипа
   * (ширина в px), а не `scaleX`: неравномерный масштаб по X искажал
   * `border-radius` и давал угловатые «заломы» на коротких подписях
   * («Все», «Мясо»). Здесь анимируется только `translateX` (GPU),
   * поэтому `rounded-full` всегда остаётся идеальной капсулой.
   */
  let pill = $state({ x: 0, w: 0, ready: false });

  async function measure() {
    const idx = items.findIndex((item) => item.id === active);
    await tick();
    const el = buttons[idx];
    if (!track || !el) return;
    const trackRect = track.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    pill = {
      x: rect.left - trackRect.left + track.scrollLeft,
      w: rect.width,
      ready: true
    };
    el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }

  // Пересчитываем позицию при смене категории.
  $effect(() => {
    void active;
    void measure();
  });

  // И при изменении размеров окна / ориентации.
  $effect(() => {
    const onResize = () => void measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  });
</script>

<div class="no-scrollbar relative -mx-1 overflow-x-auto">
  <div bind:this={track} class="relative flex gap-2 px-1 py-1">
    <!-- Перетекающий индикатор активной категории.
         Ширина — точная (px), анимируется только translateX, поэтому
         капсульная форма (rounded-full) не деформируется на коротких словах. -->
    <span
      class="bg-accent-primary ease-spring pointer-events-none absolute top-1 bottom-1 left-0 rounded-full transition-[transform,width,opacity] duration-[420ms]"
      style="width:{pill.w}px; transform: translateX({pill.x}px); opacity:{pill.ready ? 1 : 0}"
    ></span>

    {#each items as item, i (item.id)}
      <button
        type="button"
        bind:this={buttons[i]}
        class="ease-spring text-text-secondary relative inline-flex h-9 shrink-0 items-center justify-center rounded-full px-4 text-[13px] leading-none font-semibold whitespace-nowrap transition-colors duration-200
          {active === item.id ? 'text-white' : ''}"
        aria-pressed={active === item.id}
        use:tapPulse
        onclick={() => {
          impactFeedback('light');
          onSelect(item.id);
        }}
      >
        {item.label}
      </button>
    {/each}
  </div>
</div>
