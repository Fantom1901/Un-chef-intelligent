<script lang="ts">
  import { onMount } from 'svelte';
  import SimmeringPotLoader from './SimmeringPotLoader.svelte';
  import { recipe } from '$lib/state/recipe.svelte';
  import { ingredients } from '$lib/state/ingredients.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { settings } from '$lib/state/settings.svelte';
  import { impactFeedback } from '$lib/utils/haptics';
  import { normalizeRecipe } from '$lib/utils/recipe-steps';
  import { tapPulse } from '$lib/actions/tapPulse';
  import KeyRound from 'lucide-svelte/icons/key-round';

  const STATUSES = [
    { title: 'Анализируем продукты…', sub: 'Проверяем сочетаемость вкусов и текстур' },
    { title: 'Подбираем специи…', sub: 'Ищем баланс аромата и насыщенности' },
    { title: 'Томим под крышкой…', sub: 'Рассчитываем точное время и температуру' },
    { title: 'Оформляем подачу…', sub: 'Записываем пошаговый рецепт шефа' }
  ];

  let statusIndex = $state(0);

  // Твой настроенный пресет кастрюли + авто-пауза при ошибке
  const potConfig = $derived({
    boilDuration: 1.8,
    lidLift: 15,
    lidTilt: 2.5,
    potSquash: 0.02,
    steamDuration: 1.8,
    easing: 'cubic-bezier(0.2, 0.85, 0.3, 1)',
    showGlow: true,
    showSteam: recipe.status !== 'error',
    showBubbles: recipe.status !== 'error',
    paused: recipe.status === 'error'
  });

  const selectedPreview = $derived(ingredients.selected.slice(0, 6));
  const extraCount = $derived(Math.max(0, ingredients.selected.length - 6));

  /** Ошибка лимита/перегрузки бесплатного шлюза (помечена префиксом `FREE_LIMIT:`). */
  const isFreeLimit = $derived(recipe.error?.includes('FREE_LIMIT:') ?? false);
  /** Человекочитаемое сообщение об ошибке без служебного префикса. */
  const errorText = $derived(
    recipe.error?.replace('FREE_LIMIT:', '').trim() ||
      'Не удалось сгенерировать рецепт. Проверьте подключение или настройки модели.'
  );

  onMount(() => {
    void recipe.generate();
    const id = setInterval(() => {
      if (recipe.status === 'loading') {
        statusIndex = (statusIndex + 1) % STATUSES.length;
      }
    }, 2200);
    return () => clearInterval(id);
  });

  // Как только LLM ответил — плавно переходим на экран рецепта
  $effect(() => {
    // В превью Dev-студии не уводим реальную навигацию на экран рецепта.
    if (recipe.previewMode) return;
    if (recipe.status === 'ready' && recipe.recipe) {
      recipe.viewing = normalizeRecipe(recipe.recipe);
      recipe.source = 'generated';
      impactFeedback('success');
      navigation.replace('recipe');
    }
  });

  function retry() {
    impactFeedback('light');
    statusIndex = 0;
    void recipe.generate();
  }

  function cancel() {
    impactFeedback('light');
    recipe.cancel();
    navigation.pop();
  }

  /** Переход в настройки со сразу выбранной вкладкой «Свой API-ключ». */
  function connectKey() {
    impactFeedback('light');
    settings.setMode('byok');
    navigation.push('settings');
  }
</script>

<div class="bg-bg-canvas text-text-primary absolute inset-0 flex flex-col overflow-hidden select-none">
  <!-- Мягкое тёплое пятно света позади кастрюли -->
  <div
    class="pointer-events-none absolute inset-0 transition-opacity duration-500"
    class:opacity-40={recipe.status === 'error'}
    style="background: radial-gradient(circle at 50% 36%, rgba(224, 90, 58, 0.16), transparent 60%)"
  ></div>

  <!-- Центральная сцена -->
  <main class="pt-safe relative mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-6">
    <!-- Иллюстрация кастрюли -->
    <div
      class="relative flex h-[230px] w-[230px] items-center justify-center transition-transform duration-300 sm:h-[268px] sm:w-[268px]"
      class:grayscale-[35%]={recipe.status === 'error'}
    >
      <SimmeringPotLoader config={potConfig} />
    </div>

    {#if recipe.status === 'error'}
      <!-- Карточка ошибки (матовая, в стиле новой дизайн-системы) -->
      <div class="bg-bg-card border-border-subtle mt-4 w-full max-w-sm rounded-[22px] border p-5 text-center shadow-sm">
        <p class="text-text-primary text-base font-bold">
          {isFreeLimit ? 'Бесплатный сервер притомился' : 'Плита временно погасла'}
        </p>
        <p class="text-text-secondary mt-1.5 text-sm leading-relaxed">
          {errorText}
        </p>
      </div>
    {:else}
      <!-- Индикатор шагов (4 деления) -->
      <div class="mt-4 flex items-center gap-1.5">
        {#each STATUSES as _, i}
          <span
            class="h-1.5 rounded-full transition-all duration-300 {i === statusIndex
              ? 'bg-accent-primary w-6'
              : i < statusIndex
                ? 'bg-accent-primary/45 w-2'
                : 'bg-border-subtle w-2'}"
          ></span>
        {/each}
      </div>

      <!-- Сменяющийся заголовок и подзаголовок -->
      <div class="mt-4 min-h-[60px] text-center">
        {#key statusIndex}
          <div class="animate-fade-in">
            <h2 class="text-text-primary text-xl font-bold tracking-tight sm:text-2xl">
              {STATUSES[statusIndex].title}
            </h2>
            <p class="text-text-secondary mt-1 text-xs sm:text-sm">
              {STATUSES[statusIndex].sub}
            </p>
          </div>
        {/key}
      </div>

      <!-- Лента продуктов «В кастрюле» -->
      {#if selectedPreview.length > 0}
        <div class="mt-6 flex flex-wrap items-center justify-center gap-1.5 max-w-md">
          {#each selectedPreview as item (item.id)}
            <span
              class="bg-bg-card border-border-subtle text-text-secondary inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
            >
              <span>{item.emoji}</span>
              <span>{item.name}</span>
            </span>
          {/each}
          {#if extraCount > 0}
            <span
              class="bg-bg-surface text-text-muted inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold"
            >
              +{extraCount}
            </span>
          {/if}
        </div>
      {/if}
    {/if}
  </main>

  <!-- Нижний док управления -->
  <footer class="pb-safe relative shrink-0 px-4 sm:px-6">
    <div class="mx-auto flex w-full max-w-md items-center gap-2.5 pb-5">
      {#if recipe.status === 'error'}
        <div class="flex w-full flex-col gap-2.5">
          <div class="flex items-center gap-2.5">
            <button
              type="button"
              class="bg-bg-surface text-text-primary hover:bg-bg-card-hover flex h-13 flex-1 items-center justify-center rounded-2xl border border-border-subtle text-sm font-semibold transition-colors"
              use:tapPulse
              onclick={cancel}
            >
              ← К продуктам
            </button>
            <button
              type="button"
              class="bg-accent-primary hover:bg-accent-primary-hover flex h-13 flex-1 items-center justify-center rounded-2xl text-sm font-semibold text-white transition-colors"
              use:tapPulse
              onclick={retry}
            >
              Попробовать снова
            </button>
          </div>
          <button
            type="button"
            class="border-border-subtle bg-bg-card text-text-primary hover:bg-bg-card-hover flex h-12 w-full items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition-colors"
            use:tapPulse
            onclick={connectKey}
          >
            <KeyRound size={18} />
            Подключить свой ключ
          </button>
        </div>
      {:else}
        <button
          type="button"
          class="bg-bg-card hover:bg-bg-card-hover text-text-secondary hover:text-text-primary border-border-subtle mx-auto flex h-12 items-center justify-center rounded-full border px-7 text-sm font-semibold transition-colors"
          use:tapPulse
          onclick={cancel}
        >
          Отменить готовку
        </button>
      {/if}
    </div>
  </footer>
</div>