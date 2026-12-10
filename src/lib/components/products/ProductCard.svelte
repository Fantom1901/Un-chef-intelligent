<script lang="ts">
  import type { Ingredient } from '$lib/types/recipe';
  import { impactFeedback } from '$lib/utils/haptics';
  import { tapPulse } from '$lib/actions/tapPulse';

  let {
    ingredient,
    selected,
    index = 0,
    onToggle,
    onLongPress
  }: {
    ingredient: Ingredient;
    selected: boolean;
    /** Порядковый номер в списке — задаёт задержку каскадного появления. */
    index?: number;
    onToggle: (id: string) => void;
    /** Долгое нажатие по своему продукту (для удаления). */
    onLongPress?: (ingredient: Ingredient) => void;
  } = $props();

  const LONG_PRESS_MS = 500;
  /** Порог, после которого удержание пальца начинает «утапливать» карточку. */
  const HOLD_PRESS_MS = 150;

  /** Мягкое удержание: включается только при длительном нажатии, не на мгновенный тап. */
  let holdPress = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let longPressed = false;

  /** Ограничиваем каскад 300 мс, чтобы большие списки не тормозили. */
  const revealDelay = $derived(`${Math.min(index * 25, 300)}ms`);

  function startPress() {
    longPressed = false;
    // Утапливаем только при реальном удержании — мгновенный тап не должен дёргать карточку.
    holdTimer = setTimeout(() => {
      holdPress = true;
    }, HOLD_PRESS_MS);
    if (!onLongPress || !ingredient.isCustom) return;
    timer = setTimeout(() => {
      longPressed = true;
      impactFeedback('medium');
      onLongPress(ingredient);
    }, LONG_PRESS_MS);
  }

  function endPress() {
    holdPress = false;
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = undefined;
    if (timer) clearTimeout(timer);
    timer = undefined;
  }

  function handleClick() {
    // Гасим «хвостовой» клик после долгого нажатия.
    if (longPressed) {
      longPressed = false;
      return;
    }
    impactFeedback('light');
    // Тактильный импульс запускает `use:tapPulse` на самой кнопке.
    onToggle(ingredient.id);
  }
</script>

<div class="card-cell animate-reveal-up" style="animation-delay:{revealDelay}">
  <button
    type="button"
    class="product-card relative flex h-full min-h-[84px] w-full flex-col justify-between rounded-card border p-3 text-left transition-[background-color,border-color,box-shadow]
      {selected
      ? 'border-accent-border bg-accent-tint'
      : 'border-border-subtle bg-bg-card hover:bg-bg-card-hover'} {selected ? 'is-selected' : ''} {holdPress ? 'hold-press' : ''}"
    aria-pressed={selected}
    use:tapPulse
    onclick={handleClick}
    onpointerdown={startPress}
    onpointerup={endPress}
    onpointerleave={endPress}
    onpointercancel={endPress}
    oncontextmenu={(event) => event.preventDefault()}
  >
    <span class="flex items-start justify-between gap-2">
      <!-- Подложка иконки: при выборе плавно «дышит» (без сдвига макета) -->
      <span
        class="product-icon-bg bg-bg-surface flex size-[38px] shrink-0 items-center justify-center overflow-visible rounded-full text-[26px] leading-none transition-transform {selected
          ? 'scale-[1.05]'
          : ''}"
      >
        <!-- Сам эмодзи: пружинистый «выпрыгивающий» масштаб с лёгким наклоном -->
        <span
          class="product-icon-emoji block leading-none transition-transform {selected
            ? 'rotate-[-4deg] scale-[1.22]'
            : ''}"
        >
          {ingredient.emoji}
        </span>
      </span>

      <!-- Индикатор выбора: кольцо → акцентный кружок с плавной галочкой -->
      <span class="relative flex size-[20px] shrink-0 items-center justify-center">
        <span
          class="selection-ring absolute inset-0 rounded-full border-2 transition-colors {selected
            ? 'border-accent-primary bg-accent-primary'
            : 'border-border-subtle'}"
        ></span>
        <svg
          class="selection-check relative text-white transition-[opacity,transform] {selected
            ? 'scale-100 opacity-100'
            : 'scale-0 opacity-0'}"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="3.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <polyline points="4 12.5 9.5 18 20 6.5" />
        </svg>
      </span>
    </span>

    <span class="mt-2 block">
      <span class="text-text-primary line-clamp-2 text-[14px] leading-snug font-semibold">
        {ingredient.name}
      </span>
      {#if ingredient.isCustom}
        <span class="text-text-muted mt-0.5 block text-[11px] font-medium">своё</span>
      {/if}
    </span>
  </button>
</div>

<style>
  /* Ячейка сетки: изолируем layout и стили, чтобы transform/scale внутри
     карточки не пересчитывал субпиксельную высоту строки сетки. */
  .card-cell {
    contain: layout style;
    min-width: 0;
  }

  /* --- Единая физика карточки: мягкое замедление без «рывка» --- */
  .product-card {
    /* Явно перечисленные свойства — без лишних пересчётов layout.
       transform сюда не входит: им управляет только анимация импульса. */
    transition-property: background-color, border-color, box-shadow;
    transition-duration: 300ms;
    transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    /* Убираем подсветку тапа в WebView — визуальный отклик даёт сама карточка. */
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    /* Завершённый импульс не должен перекрывать каскадное появление. */
    transform-origin: center;
    /* Внешняя тень карточки — одинаковая геометрия в обоих состояниях. */
    box-shadow: var(--shadow-card);
  }

  /* Утолщение рамки выбранной карточки — только внутренней тенью:
     бокс не меняет размеры, поэтому соседние и нижние карточки не сдвигаются. */
  .product-card.is-selected {
    box-shadow:
      inset 0 0 0 1px var(--color-accent-border),
      var(--shadow-card);
  }

  /* Тактильный импульс приходит из глобальных стилей `src/app.css`
     через `use:tapPulse` (`.tap-pulse-a` / `.tap-pulse-b`). */

  /* Мягкое удержание — только при нажатии дольше 150 мс (не на мгновенный тап).
     Длительность и кривая согласованы с переходом карточки. */
  .hold-press {
    transform: scale(0.96);
    transition:
      transform 200ms cubic-bezier(0.22, 1, 0.36, 1),
      background-color 300ms cubic-bezier(0.22, 1, 0.36, 1),
      border-color 300ms cubic-bezier(0.22, 1, 0.36, 1),
      box-shadow 300ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  /* Подложка иконки «дышит» вместе с выбором. */
  .product-icon-bg {
    transition-property: transform;
    transition-duration: 320ms;
    transition-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  /* Эмодзи упруго выпрыгивает и так же мягко возвращается. */
  .product-icon-emoji {
    transition-property: transform;
    transition-duration: 340ms;
    transition-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1);
    will-change: transform;
  }

  /* Кольцо индикатора перекрашивается синхронно с фоном карточки. */
  .selection-ring {
    transition-property: background-color, border-color;
    transition-duration: 280ms;
    transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  }

  /* Заливка и галочка появляются пружинисто — как часть того же объекта. */
  .selection-check {
    transition-property: opacity, transform;
    transition-duration: 300ms;
    transition-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  /* Уважаем системную настройку «уменьшить движение». */
  @media (prefers-reduced-motion: reduce) {
    .product-card,
    .hold-press,
    .product-icon-bg,
    .product-icon-emoji,
    .selection-ring,
    .selection-check {
      transition-duration: 0.001ms;
      transition-timing-function: linear;
    }

    /* Импульс тапа отключается глобально в `src/app.css`. */
    .product-icon-emoji {
      will-change: auto;
    }
  }
</style>
