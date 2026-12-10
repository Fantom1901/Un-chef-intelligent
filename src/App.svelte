<script lang="ts">
  import { onMount } from 'svelte';
  import SafeAreaContainer from '$lib/components/layout/SafeAreaContainer.svelte';
  import HomeView from '$lib/components/products/HomeView.svelte';
  import AddProductView from '$lib/components/products/AddProductView.svelte';
  import CookingLoaderView from '$lib/components/recipe/CookingLoaderView.svelte';
  import RecipeView from '$lib/components/recipe/RecipeView.svelte';
  import CookingStepsView from '$lib/components/recipe/CookingStepsView.svelte';
  import HistoryView from '$lib/components/history/HistoryView.svelte';
  import SettingsView from '$lib/components/settings/SettingsView.svelte';
  import ConfirmView from '$lib/components/ui/ConfirmView.svelte';
  import DevStudioShell from '$lib/dev-studio/DevStudioShell.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { settings } from '$lib/state/settings.svelte';
  import { ingredients } from '$lib/state/ingredients.svelte';
  import { theme } from '$lib/state/theme.svelte';
  import { viewIn, viewOut } from '$lib/utils/transitions';

  onMount(() => {
    theme.init();
    void settings.load();
    void ingredients.loadCustom();

    const stopKeyboard = navigation.watchKeyboard();
    const stopBack = navigation.watchBack();

    return () => {
      stopKeyboard();
      stopBack();
      theme.dispose();
    };
  });

  // Применяем итоговую тему (System / Light / Dark) к документу.
  // Вся анимация перехода (View Transitions API / CSS-fallback) живёт в
  // `theme.apply()`, поэтому здесь только реагируем на смену `resolved`.
  $effect(() => {
    theme.resolved;
    theme.apply();
  });
</script>

<SafeAreaContainer>
  <div class="relative h-full min-h-0 overflow-hidden">
    {#key navigation.current}
      <div class="absolute inset-0" in:viewIn out:viewOut>
        {#if navigation.current === 'home'}
          <HomeView />
        {:else if navigation.current === 'add-product'}
          <AddProductView />
        {:else if navigation.current === 'cooking'}
          <CookingLoaderView />
        {:else if navigation.current === 'recipe'}
          <RecipeView />
        {:else if navigation.current === 'recipe-steps'}
          <CookingStepsView />
        {:else if navigation.current === 'history'}
          <HistoryView />
        {:else}
          <SettingsView />
        {/if}
      </div>
    {/key}
  </div>

  <ConfirmView />

  {#if import.meta.env.DEV}
    <!--
      Dev-студия: модульная лаборатория анимаций и просмотрщик экранов.
      В продакшене `import.meta.env.DEV` === false, поэтому вся ветка —
      мёртвый код, и весь код `src/lib/dev-studio/` вырезается из бандла.
    -->
    <DevStudioShell />
  {/if}
</SafeAreaContainer>