<script lang="ts">
  import Search from 'lucide-svelte/icons/search';
  import Plus from 'lucide-svelte/icons/plus';
  import SlidersHorizontal from 'lucide-svelte/icons/sliders-horizontal';
  import Clock from 'lucide-svelte/icons/clock';
  import Settings from 'lucide-svelte/icons/settings';
  import ChefHat from 'lucide-svelte/icons/chef-hat';
  import Screen from '$lib/components/layout/Screen.svelte';
  import FloatingDock from '$lib/components/layout/FloatingDock.svelte';
  import CategoryChips from './CategoryChips.svelte';
  import ProductGrid from './ProductGrid.svelte';
  import { ingredients } from '$lib/state/ingredients.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { settings } from '$lib/state/settings.svelte';
  import { recipe } from '$lib/state/recipe.svelte';
  import { impactFeedback } from '$lib/utils/haptics';
  import { tapPulse } from '$lib/actions/tapPulse';
  import type { IngredientCategory } from '$lib/types/recipe';

  const categories: { id: IngredientCategory | 'all'; label: string }[] = [
    { id: 'all', label: 'Все' },
    { id: 'vegetables', label: 'Овощи' },
    { id: 'fruits', label: 'Фрукты' },
    { id: 'meat', label: 'Мясо' },
    { id: 'fish', label: 'Рыба' },
    { id: 'dairy', label: 'Молочное' },
    { id: 'grains', label: 'Крупы' },
    { id: 'pantry', label: 'Бакалея' },
    { id: 'other', label: 'Другое' }
  ];

  let query = $state('');
  let category = $state<IngredientCategory | 'all'>('all');
  let optionsOpen = $state(false);

  /** Компактная квадратная кнопка дока. */
  const iconButtonClass =
    'border-border-subtle bg-bg-card text-text-primary ease-smooth flex size-12 shrink-0 items-center justify-center rounded-2xl border transition-colors duration-200';

  const subtitle = $derived(
    ingredients.count === 0
      ? 'Что есть на кухне сегодня?'
      : `Выбрано ${ingredients.count} — хватит на отличный ужин`
  );

  const hasPreferences = $derived(recipe.servings !== null || recipe.notes.trim() !== '');
  const canCook = $derived(ingredients.count > 0);

  function cook() {
    if (!settings.isConfigured) {
      navigation.push('settings');
      return;
    }
    recipe.reset();
    navigation.push('cooking');
  }
</script>

<Screen title="Холодильник" {subtitle}>
  <div class="flex flex-col gap-4">
    <!-- Поиск + быстрое добавление; на широких экранах — в ряд с категориями -->
    <div class="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
      <div class="flex gap-2 md:w-80 md:shrink-0">
        <div class="relative min-w-0 flex-1">
          <Search size={18} class="text-text-muted absolute top-1/2 left-3.5 -translate-y-1/2" />
          <input
            type="search"
            bind:value={query}
            placeholder="Поиск продукта…"
            enterkeyhint="search"
            autocapitalize="off"
            class="border-border-subtle bg-bg-card text-text-primary placeholder:text-text-muted focus:border-accent-border h-12 w-full rounded-2xl border pr-4 pl-10 text-base outline-none transition-colors"
          />
        </div>
        <button
          type="button"
          class="bg-accent-tint text-accent-primary ease-smooth flex size-12 shrink-0 items-center justify-center rounded-2xl transition-colors"
          aria-label="Добавить свой продукт"
          use:tapPulse
          onclick={() => {
            impactFeedback('light');
            navigation.push('add-product');
          }}
        >
          <Plus size={22} />
        </button>
      </div>

      <div class="min-w-0 md:flex-1">
        <CategoryChips items={categories} active={category} onSelect={(id) => (category = id)} />
      </div>
    </div>

    <!-- Необязательные пожелания к блюду (поля RecipeRequest) -->
    <div>
      <button
        type="button"
        class="text-text-secondary flex items-center gap-1.5 text-[13px] font-medium"
        aria-expanded={optionsOpen}
        use:tapPulse
        onclick={() => (optionsOpen = !optionsOpen)}
      >
        <SlidersHorizontal size={15} />
        Пожелания к блюду
        {#if hasPreferences}
          <span class="bg-accent-primary size-1.5 rounded-full"></span>
        {/if}
      </button>

      {#if optionsOpen}
        <div class="animate-scale-in mt-3 flex gap-3">
          <label class="text-text-secondary flex w-24 flex-col gap-1.5 text-xs font-semibold">
            Порций
            <input
              type="number"
              min="1"
              max="20"
              inputmode="numeric"
              bind:value={recipe.servings}
              placeholder="—"
              class="border-border-subtle bg-bg-card text-text-primary focus:border-accent-border h-11 w-full rounded-xl border px-3 text-base outline-none"
            />
          </label>
          <label class="text-text-secondary flex flex-1 flex-col gap-1.5 text-xs font-semibold">
            Пожелания
            <input
              type="text"
              bind:value={recipe.notes}
              placeholder="быстро, без глютена…"
              enterkeyhint="done"
              class="border-border-subtle bg-bg-card text-text-primary placeholder:text-text-muted focus:border-accent-border h-11 w-full rounded-xl border px-3 text-base outline-none"
            />
          </label>
        </div>
      {/if}
    </div>

    <ProductGrid {query} {category} />
  </div>

  {#snippet dock()}
    <FloatingDock>
      <button
        type="button"
        class={iconButtonClass}
        aria-label="История рецептов"
        use:tapPulse
        onclick={() => navigation.push('history')}
      >
        <Clock size={20} />
      </button>
      <button
        type="button"
        class={iconButtonClass}
        aria-label="Настройки"
        use:tapPulse
        onclick={() => navigation.push('settings')}
      >
        <Settings size={20} />
      </button>
      <button
        type="button"
        class="ease-smooth flex h-12 flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-2xl px-2.5 text-base font-semibold transition-colors duration-200
          {canCook
          ? 'bg-accent-primary hover:bg-accent-primary-hover text-white'
          : 'bg-bg-surface text-text-muted'}"
        disabled={!canCook}
        use:tapPulse
        onclick={cook}
      >
        <!-- Иконка шефа — только на широких экранах, где точно есть место под полный текст -->
        <ChefHat size={19} class="hidden shrink-0 sm:block" />
        <span class="shrink-0 whitespace-nowrap">{canCook ? 'Приготовить' : 'Выберите продукты'}</span>
        {#if canCook}
          <span class="flex shrink-0 -space-x-1.5">
            {#each ingredients.selected.slice(0, 2) as item (item.id)}
              <span
                class="bg-accent-primary-hover ring-accent-primary flex size-5 items-center justify-center rounded-full text-[11px] ring-2"
              >{item.emoji}</span
              >
            {/each}
          </span>
          <span
            class="shrink-0 rounded-full bg-black/20 px-1.5 py-0.5 text-[11px] leading-none font-bold tabular-nums"
          >
            {ingredients.count}
          </span>
        {/if}
      </button>
    </FloatingDock>
  {/snippet}
</Screen>
