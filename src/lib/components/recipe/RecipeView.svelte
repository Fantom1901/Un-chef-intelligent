<script lang="ts">
  import Sparkles from 'lucide-svelte/icons/sparkles';
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import ChefHat from 'lucide-svelte/icons/chef-hat';
  import Screen from '$lib/components/layout/Screen.svelte';
  import FloatingDock from '$lib/components/layout/FloatingDock.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import RecipeCard from './RecipeCard.svelte';
  import { recipe } from '$lib/state/recipe.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { impactFeedback } from '$lib/utils/haptics';

  const data = $derived(recipe.viewing);

  /** Сложность выводим из количества шагов (в контракте LLM её нет). */
  const difficulty = $derived(
    !data ? '' : data.steps.length <= 4 ? 'Лёгкая' : data.steps.length <= 8 ? 'Средняя' : 'Высокая'
  );
  const ingredientCount = $derived(
    data ? data.usedIngredients.length + data.missingIngredients.length : 0
  );
  const generated = $derived(recipe.source === 'generated');

  function back() {
    navigation.pop();
  }

  function regenerate() {
    navigation.push('cooking');
  }

  function startCooking() {
    impactFeedback('light');
    navigation.push('recipe-steps');
  }
</script>

{#if data}
  <Screen title={data.title}>
    {#snippet heroExtra()}
      <!-- Чистая типографическая мета-строка вместо трёх капсул -->
      <div
        class="text-text-secondary flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center text-[15px]"
      >
        <span>{data.cookingTimeMinutes} мин</span>
        <span aria-hidden="true" class="bg-border-subtle size-1 rounded-full"></span>
        <span>{ingredientCount} ингредиентов</span>
        <span aria-hidden="true" class="bg-border-subtle size-1 rounded-full"></span>
        <span>{difficulty} сложность</span>
      </div>
    {/snippet}

    <RecipeCard recipe={data} />

    {#snippet dock()}
      <FloatingDock>
        <Button
          variant="secondary"
          class="w-12 shrink-0 justify-center px-0"
          aria-label="Назад"
          title="Назад"
          onclick={back}
        >
          <ArrowLeft class="!size-5 shrink-0" />
        </Button>
        {#if generated}
          <Button
            variant="secondary"
            class="w-12 shrink-0 justify-center px-0"
            aria-label="Другой вариант"
            title="Другой вариант"
            onclick={regenerate}
          >
            <Sparkles class="!size-5 shrink-0" />
          </Button>
        {/if}
        <Button class="flex-1 whitespace-nowrap" onclick={startCooking}>
          <ChefHat class="!size-5 shrink-0" />
          Начать готовить
        </Button>
      </FloatingDock>
    {/snippet}
  </Screen>
{:else}
  <div class="bg-bg-canvas flex h-dvh items-center justify-center px-6">
    <Button variant="secondary" onclick={back}>Рецепт недоступен — назад</Button>
  </div>
{/if}
