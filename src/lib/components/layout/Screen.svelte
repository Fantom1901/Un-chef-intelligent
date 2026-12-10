<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    subtitle = '',
    heroExtra,
    dock,
    children,
    maxWidth = 'max-w-6xl',
    contentClass = '',
    headerMode = 'expanded'
  }: {
    title: string;
    subtitle?: string;
    /** Мета-информация под заголовком (например, строка с разделителями). */
    heroExtra?: Snippet;
    /** Нижний док: действия, всегда закреплён внизу экрана. */
    dock?: Snippet;
    children: Snippet;
    /** Максимальная ширина колонки на планшетах и десктопе. */
    maxWidth?: string;
    /** Доп. классы контентной зоны (нижние отступы и т.п.). */
    contentClass?: string;
    /**
     * Режим App Bar по Samsung One UI:
     * - `expanded` — экраны верхнего уровня (крупный центрированный заголовок).
     * - `collapsed` — вложенные/детальные экраны (компактная липкая шапка).
     */
    headerMode?: 'expanded' | 'collapsed';
  } = $props();

  /** Пределы высоты развёрнутой зоны (px). */
  const MIN_EXPANDED = 210;
  const MAX_EXPANDED = 290;
  /** Ниже этой высоты контейнера развёрнутый хедер отключается (лендшафт / split-screen). */
  const LOW_HEIGHT = 580;
  // [TEMP DISABLED] Магнитное дотягивание хедера временно вырезано из-за рывков при скролле.
  // Мёртвая зона snap (px) — не запускаем scrollTo на «свой же» программный скролл.
  // const SNAP_DEAD_ZONE = 4;

  let scrollEl = $state<HTMLElement | null>(null);
  /** Высота самого контейнера Screen (а не окна), чтобы работать и в DevStudio-рамках. */
  let containerHeight = $state(0);
  let scrollTop = $state(0);
  /** Максимально доступный скролл: scrollHeight − clientHeight (px). */
  let maxScroll = $state(0);

  /** Высота развёрнутой зоны ~32–36dvh, но в пределах [210, 290]px.
   *  ВАЖНО: это статичная высота hero-блока — она НИКОГДА не зависит от `scrollTop`,
   *  иначе возникает петля обратной связи «скролл → высота → layout shift → скролл». */
  const expandedHeight = $derived(
    Math.round(Math.min(MAX_EXPANDED, Math.max(MIN_EXPANDED, containerHeight * 0.34)))
  );

  /** Доля прохождения hero при скролле: 0 = в самом верху, 1 = hero уехал на свою высоту. */
  const heroProgress = $derived.by(() => {
    if (expandedHeight <= 0) return 0;
    return Math.min(1, Math.max(0, scrollTop / expandedHeight));
  });

  /** Развёрнутый режим доступен только при достаточной высоте и headerMode=expanded. */
  const canExpand = $derived(headerMode === 'expanded' && containerHeight >= LOW_HEIGHT);

  /**
   * Высота hero в потоке. Зависит ТОЛЬКО от режима/высоты контейнера (`canExpand`),
   * но НИКОГДА — от `scrollTop`, поэтому layout стабилен и петли обратной связи нет.
   * В компактном режиме (`collapsed` / низкий контейнер) hero схлопнут в 0.
   */
  const heroHeight = $derived(canExpand ? expandedHeight : 0);

  /**
   * Доступного скролла хватает, чтобы полностью свернуть hero (и проявить бар)?
   * Если контента мало (напр. «Настройки») и `maxScroll < heroHeight`, полное
   * сворачивание невозможно — тогда компактный бар НЕ показываем вовсе, чтобы он
   * не «зависал» в промежуточной прозрачности. Hero остаётся в исходном виде.
   */
  const hasEnoughScroll = $derived(maxScroll >= heroHeight);

  /**
   * Прогресс появления компактного бара: 0 = полностью прозрачен, 1 = полностью виден.
   * Бар проявляется только в последней трети пути (60%–100% высоты hero), когда
   * крупный заголовок уже почти уехал за верхний край. Это чисто GPU-свойство
   * (`opacity`/`transform`) — не вызывает reflow и не ломает композитный слой бара.
   *
   * ВАЖНО: прогресс считается относительно `expandedHeight` (а не `maxScroll`),
   * поэтому на длинных экранах бар появляется сразу, как только hero уходит за
   * верхний край, а не растягивается на всю длину страницы.
   */
  const barProgress = $derived.by(() => {
    if (!canExpand || !hasEnoughScroll) return 0;
    const t = (heroProgress - 0.6) / 0.4;
    return Math.min(1, Math.max(0, t));
  });

  /** Прозрачность текста hero: 1 → 0 (тоже только opacity, без геометрии). */
  const heroTextOpacity = $derived(canExpand ? 1 - barProgress : 1);

  function onScroll() {
    if (scrollEl) {
      scrollTop = scrollEl.scrollTop;
      maxScroll = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
    }
    // [TEMP DISABLED] Магнитное дотягивание хедера временно вырезано из-за рывков при скролле.
    // Fallback для WebView без `scrollend`: доводили шапку после паузы.
    // if (!hasScrollEnd && canExpand) {
    //   clearTimeout(snapTimer);
    //   snapTimer = setTimeout(snap, 140);
    // }
  }

  // [TEMP DISABLED] Магнитное дотягивание хедера временно вырезано из-за рывков при скролле.
  // Snap-доводка (шапка не должна зависать на полпути). Если понадобится вернуть —
  // раскомментировать и проверить на реальном устройстве.
  // function snap() {
  //   if (!scrollEl || !canExpand) return;
  //   const top = scrollEl.scrollTop;
  //   // Вне переходной зоны (с учётом мёртвой зоны) доводить нечего.
  //   if (top <= SNAP_DEAD_ZONE || top >= collapseThreshold) return;
  //
  //   const maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight;
  //
  //   // Контента недостаточно для полного сворачивания хедера: если пользователь
  //   // доскроллил до нижней половины — не отбрасываем его наверх, чтобы он мог
  //   // спокойно дочитать низ страницы (напр. «Совет шефа»).
  //   if (maxScroll < collapseThreshold && top >= maxScroll * 0.4) return;
  //
  //   scrollEl.scrollTo({
  //     top: top < collapseThreshold / 2 ? 0 : collapseThreshold,
  //     behavior: 'smooth'
  //   });
  // }

  /** Поддержка нативного `scrollend` (современные WebView). */
  // [TEMP DISABLED] Магнитное дотягивание хедера временно вырезано из-за рывков при скролле.
  // const hasScrollEnd = typeof window !== 'undefined' && 'onscrollend' in window;
  // let snapTimer: ReturnType<typeof setTimeout>;

  $effect(() => {
    const el = scrollEl;
    if (!el) return;
    // Первичный замер доступного скролла (до первого события scroll).
    maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    el.addEventListener('scroll', onScroll, { passive: true });
    // Пересчитываем при изменении размеров контента/контейнера (шрифт, док, ориентация).
    const ro = new ResizeObserver(() => {
      maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    });
    ro.observe(el);
    // [TEMP DISABLED] Магнитное дотягивание хедера временно вырезано из-за рывков при скролле.
    // if (hasScrollEnd) el.addEventListener('scrollend', snap);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
      // [TEMP DISABLED] Магнитное дотягивание хедера временно вырезано из-за рывков при скролле.
      // if (hasScrollEnd) el.removeEventListener('scrollend', snap);
      // clearTimeout(snapTimer);
    };
  });

  // [TEMP DISABLED] Магнитное дотягивание хедера временно вырезано из-за рывков при скролле.
  // Авто-сброс скролла при переходе в компактный режим — программный перехват, дававший рывок.
  // $effect(() => {
  //   if (!canExpand && scrollEl && scrollEl.scrollTop !== 0) {
  //     scrollEl.scrollTop = 0;
  //     scrollTop = 0;
  //   }
  // });
</script>

<!--
  Каркас экрана по Samsung One UI (One-Handed Ergonomics):
  • Viewing Area — верхняя высокая шапка с крупным заголовком (неинтерактивная).
  • Interaction Area — скроллящийся контент, начинающийся ближе к середине.
  • Компактный верхний бар плавно проявляется, когда hero уезжает за верхний край.

  АРХИТЕКТУРА (важно для производительности скролла):
  • Hero — обычный блок в потоке скролла с ФИКСИРОВАННОЙ высотой. Он никогда не
    меняет `height`/`top`/`padding` от `scrollTop`, поэтому уезжает вверх 1:1 без
    петли обратной связи «скролл → layout shift → скролл».
  • Компактный бар закреплён `absolute top-0` вне потока и управляется ТОЛЬКО
    GPU-свойствами: `opacity` и `transform`. Его фон и `backdrop-filter` зафиксированы
    отдельным композитным слоем (`will-change`, `translateZ(0)`), чтобы при смене
    прозрачности слой не пересоздавался (без мигания на Android WebView).
  • `pointer-events` бара включается только при `barProgress > 0.8`, чтобы невидимый
    бар не перехватывал тапы.
  Высота контейнера считается от самого Screen (bind:clientHeight), поэтому работает
  и в DevStudio-рамках (mobile-sm / mobile-lg).
-->
<div
  class="bg-bg-canvas relative flex h-dvh w-full flex-col overflow-hidden"
  bind:clientHeight={containerHeight}
>
  <!-- Компактный верхний бар: вне потока.
       КРИТИЧНО для blur в Chromium/Android WebView: НИ у этой обёртки, ни у её
       родителей не должно быть `opacity < 1`, `transform`, `filter` или
       `will-change: opacity` — иначе создаётся изолированный Backdrop Root, и
       слой с `backdrop-filter` видит под собой пустой буфер вместо скролл-контента.
       Поэтому появление бара управляется ТОЛЬКО через CSS-переменную
       `--bar-progress` (альфа фона + радиус блюра), а не через `opacity`.
       Скрытие при `barProgress === 0` — через `visibility: hidden`. -->
  <div
    class="{barProgress > 0
      ? 'visible'
      : 'invisible'} {barProgress > 0.8
      ? 'pointer-events-auto'
      : 'pointer-events-none'} absolute inset-x-0 top-0 z-20"
    style="--bar-progress:{barProgress};"
    aria-hidden={barProgress < 0.8}
  >
    <!-- Слой фона с блюром: отдельный узел, строго `opacity: 1`, без transform. -->
    <div class="compact-bar-blur pt-safe border-border-subtle border-b">
      <div class="mx-auto flex w-full {maxWidth} items-center px-6 py-2.5 sm:px-8 lg:px-10">
        <h1
          class="text-text-primary truncate text-[17px] leading-tight font-semibold tracking-tight"
          style="opacity:{barProgress}; transition: opacity 0.15s linear;"
        >
          {title}
        </h1>
      </div>
    </div>
  </div>

  <!--
    `pt-safe` на scroll-зоне: верхний контент (и hero в expanded-режиме, и первое
    поле в collapsed) не залезает под системную шторку / статус-бар Android.
    Компактный бар (absolute top-0) имеет собственный `pt-safe` и с этим не конфликтует.
    Скролл к активному инпуту при открытии клавиатуры обеспечивает
    `interactive-widget=resizes-content` в index.html.
  -->
  <main
    class="scroll-y min-h-0 flex-1 overflow-y-auto overscroll-contain pt-safe"
    bind:this={scrollEl}
  >
    <!-- Viewing Area: hero с СТАТИЧНОЙ высотой — уезжает вверх естественно, 1:1 со скроллом. -->
    <header
      class="mx-auto flex w-full {maxWidth} flex-col justify-center overflow-hidden px-6 text-center sm:px-8 lg:px-10"
      style="height:{heroHeight}px;"
      aria-hidden={barProgress > 0.85}
    >
      <div
        class="flex flex-col items-center"
        style="opacity:{heroTextOpacity}; transition: opacity 0.12s linear;"
      >
        <h1
          class="text-text-primary text-3xl leading-[1.12] font-semibold tracking-tight text-balance sm:text-4xl"
        >
          {title}
        </h1>
        {#if subtitle}
          <p class="text-text-secondary mt-2.5 text-[15px] leading-snug text-pretty">{subtitle}</p>
        {/if}
        {#if heroExtra}<div class="mt-3 flex justify-center">{@render heroExtra()}</div>{/if}
      </div>
    </header>

    <!-- Interaction Area: основной контент -->
    <div
      class="mx-auto w-full {maxWidth} px-6 sm:px-8 lg:px-10 {dock
        ? 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]'
        : 'pb-8'} {contentClass}"
    >
      {@render children()}
    </div>
  </main>

  {#if dock}
    <footer class="bg-bg-elevated border-border-subtle shrink-0 border-t pb-safe">
      {@render dock()}
    </footer>
  {/if}
</div>

<style>
  /*
    Слой фона компактного хедера (матовое стекло).
    - Явный `backdrop-filter` + `-webkit-` (не полагаемся на утилиту Tailwind,
      которая на токене через CSS-переменную может не дать нужный цвет).
    - Появление управляется ТОЛЬКО через `--bar-progress` (альфа фона + радиус
      блюра). Здесь НЕТ `opacity < 1`, `transform`, `filter` или
      `will-change: opacity` — иначе Chromium/Android WebView изолирует слой
      (Backdrop Root) и перестаёт размывать скролл-контент под хедером.
    - `opacity` строго `1`, чтобы слой не создавал группу прозрачности.
  */
  .compact-bar-blur {
    background-color: color-mix(
      in srgb,
      var(--color-bg-canvas) calc(var(--bar-progress, 0) * 78%),
      transparent
    );
    backdrop-filter: blur(calc(var(--bar-progress, 0) * 16px));
    -webkit-backdrop-filter: blur(calc(var(--bar-progress, 0) * 16px));
    box-shadow: 0 1px 12px rgba(0, 0, 0, 0.06);
    opacity: 1;
    transition:
      background-color 0.15s linear,
      backdrop-filter 0.15s linear,
      -webkit-backdrop-filter 0.15s linear;
  }
</style>
