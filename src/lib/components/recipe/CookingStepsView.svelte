<script lang="ts">
  import { untrack } from 'svelte';
  import { fly } from 'svelte/transition';
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import ArrowRight from 'lucide-svelte/icons/arrow-right';
  import Check from 'lucide-svelte/icons/check';
  import Home from 'lucide-svelte/icons/home';
  import Pause from 'lucide-svelte/icons/pause';
  import Play from 'lucide-svelte/icons/play';
  import RotateCcw from 'lucide-svelte/icons/rotate-ccw';
  import Screen from '$lib/components/layout/Screen.svelte';
  import FloatingDock from '$lib/components/layout/FloatingDock.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import { recipe } from '$lib/state/recipe.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { impactFeedback, vibrate } from '$lib/utils/haptics';

  const data = $derived(recipe.viewing);
  const steps = $derived(data?.steps ?? []);

  let currentStep = $state(0);

  /** Направление последнего перехода: +1 — вперёд, -1 — назад (для анимации). */
  let direction = $state(1);
  /** Смещение карточки за пальцем во время свайпа (px). */
  let dragX = $state(0);

  /** Состояние таймеров по индексу шага — переживает перелистывание слайдов. */
  interface TimerState {
    remaining: number;
    running: boolean;
    done: boolean;
  }
  let timers = $state<Record<number, TimerState>>({});

  /** Подпись набора запущенных таймеров: меняется только при старте/остановке. */
  const runningKey = $derived(
    Object.entries(timers)
      .filter(([, state]) => state.running)
      .map(([key]) => key)
      .sort()
      .join(',')
  );

  /** Читает состояние таймера шага (без сайд-эффектов — инициализация в `$effect`). */
  function timerFor(index: number): TimerState | undefined {
    const total = steps[index]?.timerSeconds;
    if (!total || total <= 0) return undefined;
    return timers[index] ?? { remaining: total, running: false, done: false };
  }

  // Инициализируем таймеры для всех шагов при появлении данных.
  $effect(() => {
    if (steps.length === 0) return;
    const current = untrack(() => timers);
    const next: Record<number, TimerState> = { ...current };
    let changed = false;
    steps.forEach((step, i) => {
      const total = step.timerSeconds ?? 0;
      if (total > 0 && !next[i]) {
        next[i] = { remaining: total, running: false, done: false };
        changed = true;
      }
    });
    if (changed) timers = next;
  });

  /** Мягкий звуковой сигнал завершения через Web Audio API. */
  async function playChime() {
    try {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      if (ctx.state === 'suspended') await ctx.resume();
      const now = ctx.currentTime;
      [880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = now + i * 0.18;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
      setTimeout(() => void ctx.close(), 900);
    } catch {
      // Звук недоступен (WebView/браузер) — не мешаем работе интерфейса.
    }
  }

  /** Единый тик для всех запущенных таймеров. */
  $effect(() => {
    // Реактивно зависят только от набора запущенных таймеров (подпись `runningKey`),
    // поэтому тиканье не пересоздаёт интервал. Чтение/запись `timers` — без трекинга.
    if (!runningKey) return;
    const id = setInterval(() => {
      const current = untrack(() => timers);
      const next: Record<number, TimerState> = { ...current };
      let completed = false;
      for (const [key, state] of Object.entries(next)) {
        if (!state.running) continue;
        const remaining = state.remaining - 1;
        if (remaining <= 0) {
          next[Number(key)] = { remaining: 0, running: false, done: true };
          completed = true;
        } else {
          next[Number(key)] = { ...state, remaining };
        }
      }
      timers = next;
      if (completed) {
        impactFeedback('success');
        vibrate([200, 100, 200]);
        void playChime();
      }
    }, 1000);
    return () => clearInterval(id);
  });

  function formatTime(total: number): string {
    const safe = Math.max(0, total);
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function toggleTimer(index: number) {
    const total = steps[index]?.timerSeconds ?? 0;
    const state = timers[index] ?? { remaining: total, running: false, done: false };
    impactFeedback('light');
    if (state.done) {
      timers = { ...timers, [index]: { remaining: total || state.remaining, running: true, done: false } };
      return;
    }
    timers = { ...timers, [index]: { ...state, running: !state.running } };
  }

  function resetTimer(index: number) {
    const total = steps[index]?.timerSeconds;
    if (!total) return;
    impactFeedback('light');
    timers = { ...timers, [index]: { remaining: total, running: false, done: false } };
  }

  function goTo(index: number) {
    if (index < 0 || index >= steps.length) return;
    if (index === currentStep) return;
    impactFeedback('light');
    direction = index > currentStep ? 1 : -1;
    currentStep = index;
  }

  function next() {
    if (currentStep < steps.length - 1) {
      goTo(currentStep + 1);
    } else {
      finish();
    }
  }

  function prev() {
    if (currentStep === 0) {
      navigation.pop();
    } else {
      goTo(currentStep - 1);
    }
  }

  function finish() {
    impactFeedback('success');
    navigation.reset('home');
  }

  function goHome() {
    impactFeedback('light');
    navigation.reset('home');
  }

  /* --------------------------- Свайпы по карточке --------------------------- */

  const SWIPE_THRESHOLD = 55;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchActive = false;
  /** Горизонтальный жест подтверждён (можно двигать карточку за пальцем). */
  let horizontalDrag = false;

  function onTouchStart(e: TouchEvent) {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchActive = true;
    horizontalDrag = false;
    dragX = 0;
  }

  function onTouchMove(e: TouchEvent) {
    if (!touchActive) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;

    // Определяем доминирующее направление один раз, чтобы не «дёргать» карточку.
    if (!horizontalDrag) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) <= Math.abs(dy)) {
        // Вертикальный жест — отдаём скроллу, карточку не двигаем.
        touchActive = false;
        return;
      }
      horizontalDrag = true;
    }

    // Лёгкое сопротивление за границами (нет соседнего шага в эту сторону).
    const atStart = currentStep === 0 && dx > 0;
    const atEnd = currentStep === steps.length - 1 && dx < 0;
    dragX = (atStart || atEnd) ? dx * 0.25 : dx;
  }

  function onTouchEnd(e: TouchEvent) {
    if (!touchActive) {
      dragX = 0;
      return;
    }
    touchActive = false;
    const wasHorizontal = horizontalDrag;
    horizontalDrag = false;

    const touch = e.changedTouches[0];
    const dx = touch ? touch.clientX - touchStartX : 0;
    const dy = touch ? touch.clientY - touchStartY : 0;
    dragX = 0;

    if (!wasHorizontal) return;
    // Игнорируем короткие/вертикальные жесты (скролл текста шага).
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) next();
    else prev();
  }

  const stepTitle = $derived(
    data ? steps[currentStep]?.title || `Шаг ${currentStep + 1}` : 'Готовка'
  );
</script>

{#if data && steps.length > 0}
  <Screen title={stepTitle} subtitle={data.title} contentClass="flex flex-col">
    <!-- Карточка текущего шага (область свайпа).
         ВАЖНО: во время in/out-анимации в DOM живут два слайда одновременно,
         поэтому каждый слайд лежит в ОДНОЙ ячейке CSS Grid (col/row-start-1) и
         накладывается строго друг на друга, а не встаёт рядом в flex-потоке —
         иначе при свайпе съедался правый отступ карточки.

         СКРОЛЛ: вертикальную прокрутку отдаём внешнему контейнеру Screen
         (`main.scroll-y`), поэтому карточка растёт по контенту (без `h-full`
         и внутреннего `overflow`), а страница целиком листается пальцем.
         Горизонтальный свайп — только `touch-pan-y`, без `preventDefault`. -->
    <div
      class="touch-pan-y select-allow grid min-h-[52dvh] flex-1 grid-cols-1 grid-rows-1"
      role="group"
      aria-roledescription="слайд шага"
      ontouchstart={onTouchStart}
      ontouchmove={onTouchMove}
      ontouchend={onTouchEnd}
      ontouchcancel={onTouchEnd}
    >
      {#key currentStep}
        <div
          class="col-start-1 row-start-1 flex min-h-0 min-w-0"
          in:fly={{ x: direction > 0 ? 240 : -240, duration: 280, opacity: 0.2 }}
          out:fly={{ x: direction > 0 ? -240 : 240, duration: 280, opacity: 0.2 }}
        >
          <div
            class="border-border-subtle bg-bg-card card-shadow rounded-card flex min-h-[52dvh] w-full flex-1 flex-col gap-5 border p-6 sm:p-7 {dragX ===
            0
              ? 'transition-transform duration-200 ease-out'
              : ''}"
            style="transform: translateX({dragX}px)"
          >
            <p
              class="text-text-primary text-[15px] leading-relaxed font-medium text-pretty sm:text-base {(steps[
                currentStep
              ].timerSeconds ?? 0) > 0
                ? ''
                : 'my-auto'}"
            >
              {steps[currentStep].text}
            </p>

            {#if (steps[currentStep].timerSeconds ?? 0) > 0}
              {@const timer = timerFor(currentStep)}
              {#if timer}
                <div
                  class="ease-smooth mt-auto flex flex-col gap-3 rounded-2xl border p-4 pt-6 transition-colors duration-300 {timer.done
                    ? 'border-fresh-badge bg-fresh-tint'
                    : 'border-border-subtle bg-bg-surface'}"
                >
                  <div class="flex items-center justify-between gap-3">
                    <span class="text-text-secondary min-w-0 flex-1 truncate text-sm font-medium">
                      {steps[currentStep].timerLabel || 'Таймер'}
                    </span>
                    <span
                      class="text-text-primary text-2xl font-bold tabular-nums {timer.done
                        ? 'text-fresh-badge'
                        : ''}"
                    >
                      {formatTime(timer.remaining)}
                    </span>
                  </div>

                  <div class="flex gap-2">
                    <Button
                      variant={timer.done ? 'secondary' : 'primary'}
                      class="h-11 flex-1 gap-1.5 px-3 text-sm"
                      onclick={() => toggleTimer(currentStep)}
                    >
                      {#if timer.running}
                        <Pause class="!size-4 shrink-0" />
                        Пауза
                      {:else if timer.done}
                        <RotateCcw class="!size-4 shrink-0" />
                        Заново
                      {:else}
                        <Play class="!size-4 shrink-0" />
                        Старт
                      {/if}
                    </Button>
                    <Button
                      variant="secondary"
                      class="h-11 w-12 shrink-0 justify-center px-0"
                      aria-label="Сброс таймера"
                      title="Сброс таймера"
                      onclick={() => resetTimer(currentStep)}
                    >
                      <RotateCcw class="!size-5 shrink-0" />
                    </Button>
                  </div>
                </div>
              {/if}
            {/if}
          </div>
        </div>
      {/key}
    </div>


    {#snippet dock()}
      <FloatingDock>
        <div class="flex w-full flex-col">
          <!-- Сегментированный прогресс-бар (как в сторис) -->
          <div class="flex w-full items-center gap-1.5 pb-2.5">
            {#each steps as _, i}
              <span
                class="h-1.5 flex-1 rounded-full transition-colors duration-300 {i <= currentStep
                  ? 'bg-accent-primary'
                  : 'bg-border-subtle'}"
              ></span>
            {/each}
          </div>

          <div class="flex w-full items-center gap-3">
            <Button
              variant="secondary"
              class="w-12 shrink-0 justify-center px-0"
              aria-label="На главный экран"
              title="На главный экран"
              onclick={goHome}
            >
              <Home class="!size-5 shrink-0" />
            </Button>
            <Button
              variant="secondary"
              class="w-12 shrink-0 justify-center px-0"
              aria-label="Предыдущий шаг"
              title="Предыдущий шаг"
              onclick={prev}
            >
              <ArrowLeft class="!size-5 shrink-0" />
            </Button>
            <Button class="flex-1 whitespace-nowrap" onclick={next}>
              {#if currentStep < steps.length - 1}
                Дальше
                <ArrowRight class="!size-5 shrink-0" />
              {:else}
                Готово!
                <Check class="!size-5 shrink-0" />
              {/if}
            </Button>
          </div>
        </div>
      </FloatingDock>
    {/snippet}
  </Screen>
{:else}
  <div class="bg-bg-canvas flex h-dvh items-center justify-center px-6">
    <Button variant="secondary" onclick={() => navigation.reset('home')}>К продуктам</Button>
  </div>
{/if}

