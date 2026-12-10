<script lang="ts">
  import Sun from 'lucide-svelte/icons/sun';
  import Moon from 'lucide-svelte/icons/moon';
  import HomeView from '$lib/components/products/HomeView.svelte';
  import AddProductView from '$lib/components/products/AddProductView.svelte';
  import CookingLoaderView from '$lib/components/recipe/CookingLoaderView.svelte';
  import RecipeView from '$lib/components/recipe/RecipeView.svelte';
  import CookingStepsView from '$lib/components/recipe/CookingStepsView.svelte';
  import HistoryView from '$lib/components/history/HistoryView.svelte';
  import SettingsView from '$lib/components/settings/SettingsView.svelte';
  import ViewportFrame from '../wrappers/ViewportFrame.svelte';
  import { studio, type ScenarioId, type StudioScreen, type ViewportPreset } from '../studio.svelte';
  import { recipe } from '$lib/state/recipe.svelte';
  import { history } from '$lib/state/history.svelte';
  import { theme } from '$lib/state/theme.svelte';
  import { fillSelection, clearSelection } from '../mocks/ingredients';
  import { SHORT_RECIPE, LONG_RECIPE, MOCK_HISTORY } from '../mocks/recipes';
  import { tapPulse } from '$lib/actions/tapPulse';

  const SCREENS: { id: StudioScreen; label: string }[] = [
    { id: 'home', label: '🏠 Холодильник' },
    { id: 'cooking', label: '🍲 Готовка' },
    { id: 'recipe', label: '📖 Рецепт' },
    { id: 'recipe-steps', label: '🔥 Готовка по шагам' },
    { id: 'history', label: '🕘 История' },
    { id: 'settings', label: '⚙️ Настройки' },
    { id: 'add-product', label: '➕ Новый продукт' }
  ];

  const VIEWPORTS: { id: ViewportPreset; label: string }[] = [
    { id: 'full', label: 'На всю ширину' },
    { id: 'mobile-sm', label: 'Телефон S' },
    { id: 'mobile-lg', label: 'Телефон L' },
    { id: 'tablet', label: 'Планшет' }
  ];

  /** Быстрые сценарии, доступные для каждого экрана. */
  const SCENARIOS: Partial<Record<StudioScreen, { id: ScenarioId; label: string }[]>> = {
    cooking: [
      { id: 'loading', label: 'Загрузка (кастрюля)' },
      { id: 'error', label: 'Ошибка' }
    ],
    recipe: [
      { id: 'short', label: 'Короткий рецепт' },
      { id: 'longgrid', label: 'Длинный рецепт' },
      { id: 'from-history', label: 'Из истории' }
    ],
    'recipe-steps': [
      { id: 'short', label: 'Короткий рецепт' },
      { id: 'longgrid', label: 'Длинный рецепт' },
      { id: 'from-history', label: 'Из истории' }
    ],
    history: [
      { id: 'empty', label: 'Пусто' },
      { id: 'filled', label: 'С рецептами' }
    ]
  };

  const scenarioBtn =
    'rounded-lg border border-white/10 bg-[#23201E] px-3 py-2 text-left text-[11px] text-[#A8A096] transition hover:text-white';

  /** Приводит моковое состояние сторов в соответствие выбранному сценарию. */
  function applyScenario() {
    const screen = studio.activeScreen;
    const scenario = studio.screenScenario;

    if (screen === 'cooking') {
      recipe.recipe = null;
      recipe.error = scenario === 'error' ? 'Демо-ошибка: провайдер недоступен (превью).' : null;
      recipe.status = scenario === 'error' ? 'error' : 'loading';
    } else if (screen === 'recipe') {
      recipe.viewing = scenario === 'longgrid' ? LONG_RECIPE : SHORT_RECIPE;
      recipe.source = scenario === 'from-history' ? 'history' : 'generated';
    } else if (screen === 'recipe-steps') {
      recipe.viewing = scenario === 'longgrid' ? LONG_RECIPE : SHORT_RECIPE;
      recipe.source = scenario === 'from-history' ? 'history' : 'generated';
    } else if (screen === 'history') {
      history.error = null;
      history.items = scenario === 'filled' ? [...MOCK_HISTORY] : [];
    }
  }

  // Применяем сценарий до монтирования превью и при каждом его изменении.
  applyScenario();
  $effect(() => {
    void studio.activeScreen;
    void studio.screenScenario;
    applyScenario();
  });

  const scenarios = $derived(SCENARIOS[studio.activeScreen] ?? []);
</script>
<div class="flex h-full min-h-0 flex-col lg:flex-row">
  <!-- Превью экрана -->
  <div class="min-h-0 flex-1 bg-[#0E0D0C]">
    <ViewportFrame preset={studio.viewportPreset} simulateSafeArea={studio.simulateSafeArea}>
      {#if studio.activeScreen === 'home'}
        <HomeView />
      {:else if studio.activeScreen === 'cooking'}
        <CookingLoaderView />
      {:else if studio.activeScreen === 'recipe'}
        <RecipeView />
      {:else if studio.activeScreen === 'recipe-steps'}
        <CookingStepsView />
      {:else if studio.activeScreen === 'history'}
        <HistoryView />
      {:else if studio.activeScreen === 'settings'}
        <SettingsView />
      {:else}
        <AddProductView />
      {/if}
    </ViewportFrame>
  </div>

  <!-- Панель управления превью -->
  <aside class="flex w-full shrink-0 flex-col gap-5 overflow-y-auto border-t border-white/10 bg-[#1C1A18] p-5 max-h-[45dvh] lg:w-80 lg:border-t-0 lg:border-l lg:max-h-none">
    <!-- Выбор экрана -->
    <div class="space-y-2">
      <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A8A096]">Экран</span>
      <div class="grid grid-cols-2 gap-1.5">
        {#each SCREENS as screen (screen.id)}
          <button
            class="rounded-lg border px-2.5 py-2 text-left text-[11px] transition
                   {studio.activeScreen === screen.id
                     ? 'border-[#E05A3A] bg-[#E05A3A]/15 font-medium text-white'
                     : 'border-white/10 bg-[#23201E] text-[#A8A096] hover:text-white'}"
            use:tapPulse
            onclick={() => studio.setScreen(screen.id)}
          >
            {screen.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Вьюпорт -->
    <div class="space-y-2">
      <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A8A096]">Вьюпорт</span>
      <div class="grid grid-cols-2 gap-1.5">
        {#each VIEWPORTS as vp (vp.id)}
          <button
            class="rounded-lg border px-2.5 py-2 text-[11px] transition
                   {studio.viewportPreset === vp.id
                     ? 'border-[#E05A3A] bg-[#E05A3A]/15 font-medium text-white'
                     : 'border-white/10 bg-[#23201E] text-[#A8A096] hover:text-white'}"
            use:tapPulse
            onclick={() => studio.setViewport(vp.id)}
          >
            {vp.label}
          </button>
        {/each}
      </div>
      <label class="flex cursor-pointer items-center justify-between rounded-lg border border-white/5 bg-[#23201E] px-3 py-2 text-[11px]">
        <span>Имитация safe-area (чёлка)</span>
        <input
          type="checkbox"
          checked={studio.simulateSafeArea}
          onchange={() => studio.toggleSafeArea()}
          class="accent-[#E05A3A]"
        />
      </label>
    </div>
    <!-- Быстрые сценарии для активного экрана -->
    <div class="space-y-2">
      <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A8A096]">Сценарии</span>

      {#if studio.activeScreen === 'home'}
        <div class="grid gap-1.5">
          <button class={scenarioBtn} use:tapPulse onclick={() => fillSelection(8)}>
            Наполнить холодильник (8 шт.)
          </button>
          <button class={scenarioBtn} use:tapPulse onclick={() => clearSelection()}>Очистить</button>
        </div>
      {:else if scenarios.length > 0}
        <div class="grid gap-1.5">
          {#each scenarios as s (s.id)}
            <button
              class="rounded-lg border px-3 py-2 text-left text-[11px] transition
                     {studio.screenScenario === s.id
                       ? 'border-[#E05A3A] bg-[#E05A3A]/15 font-medium text-white'
                       : 'border-white/10 bg-[#23201E] text-[#A8A096] hover:text-white'}"
              use:tapPulse
              onclick={() => studio.setScenario(s.id)}
            >
              {s.label}
            </button>
          {/each}
        </div>
      {:else}
        <p class="rounded-lg bg-[#23201E] px-3 py-2 text-[11px] text-[#6B645C]">
          Для этого экрана нет быстрых сценариев.
        </p>
      {/if}
    </div>

    <!-- Глобальный переключатель темы -->
    <div class="space-y-2">
      <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A8A096]">Тема</span>
      <div class="flex rounded-xl border border-white/10 bg-[#141312] p-1 text-[11px]">
        <button
          class="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 transition
                 {theme.resolved === 'light' ? 'bg-white font-semibold text-black' : 'text-[#A8A096] hover:text-white'}"
          use:tapPulse
          onclick={() => theme.set('light')}
        >
          <Sun size={14} /> Светлая
        </button>
        <button
          class="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 transition
                 {theme.resolved === 'dark' ? 'bg-white font-semibold text-black' : 'text-[#A8A096] hover:text-white'}"
          use:tapPulse
          onclick={() => theme.set('dark')}
        >
          <Moon size={14} /> Тёмная
        </button>
      </div>
    </div>
  </aside>
</div>



