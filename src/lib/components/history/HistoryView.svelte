<script lang="ts">
  import { onMount } from 'svelte';
  import HistoryIcon from 'lucide-svelte/icons/history';
  import Trash from 'lucide-svelte/icons/trash-2';
  import Clock from 'lucide-svelte/icons/clock';
  import Search from 'lucide-svelte/icons/search';
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import Screen from '$lib/components/layout/Screen.svelte';
  import FloatingDock from '$lib/components/layout/FloatingDock.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import { history } from '$lib/state/history.svelte';
  import { recipe } from '$lib/state/recipe.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { confirm } from '$lib/state/confirm.svelte';
  import { tapPulse } from '$lib/actions/tapPulse';
  import type { SavedRecipe } from '$lib/types/recipe';

  let query = $state('');

  onMount(() => {
    // В превью Dev-студии не читаем реальную БД, чтобы не затирать моки.
    if (!recipe.previewMode) void history.load();
  });

  const visible = $derived(
    history.items.filter((item) =>
      item.recipe.title.toLowerCase().includes(query.trim().toLowerCase())
    )
  );

  function formatDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function open(item: SavedRecipe) {
    recipe.openFromHistory(item.recipe);
    navigation.push('recipe');
  }

  function requestDelete(item: SavedRecipe) {
    confirm.ask({
      title: 'Удалить рецепт?',
      description: `«${item.recipe.title}» будет удалён из истории.`,
      confirmLabel: 'Удалить',
      destructive: true,
      onConfirm: () => void history.remove(item.id)
    });
  }

  function requestClear() {
    confirm.ask({
      title: 'Очистить историю?',
      description: 'Все сохранённые рецепты будут удалены без возможности восстановления.',
      confirmLabel: 'Очистить',
      destructive: true,
      onConfirm: () => void history.clear()
    });
  }
</script>

<Screen title="История" subtitle="Ваши сохранённые рецепты">

  {#if history.items.length > 0}
    <div class="mb-3 flex gap-2">
      <div class="relative min-w-0 flex-1">
        <Search size={18} class="text-text-muted absolute top-1/2 left-3.5 -translate-y-1/2" />
        <input
          type="search"
          bind:value={query}
          placeholder="Поиск рецепта…"
          enterkeyhint="search"
          autocapitalize="off"
          class="border-border-subtle bg-bg-card text-text-primary placeholder:text-text-muted focus:border-accent-border h-12 w-full rounded-2xl border pr-4 pl-10 text-base outline-none transition-colors"
        />
      </div>
      <button
        type="button"
        class="border-border-subtle bg-bg-card text-text-muted ease-spring flex size-12 shrink-0 items-center justify-center rounded-2xl border transition-colors"
        aria-label="Очистить историю"
        use:tapPulse
        onclick={requestClear}
      >
        <Trash size={20} />
      </button>
    </div>
  {/if}

  {#if history.error}
    <p class="mb-3 text-sm text-red-500">{history.error}</p>
  {/if}

  {#if visible.length > 0}
    <ul class="flex flex-col gap-2.5">
      {#each visible as item, i (item.id)}
        <li class="animate-reveal-up" style="animation-delay:{Math.min(i * 25, 300)}ms">
          <div
            class="border-border-subtle bg-bg-card card-shadow flex items-stretch overflow-hidden rounded-card border"
          >
            <button
              type="button"
              class="flex flex-1 flex-col items-start gap-1 px-4 py-3.5 text-left"
              use:tapPulse
              onclick={() => open(item)}
            >
              <span class="text-text-primary font-semibold">{item.recipe.title}</span>
              <span class="text-text-secondary flex items-center gap-2 text-xs">
                <span class="flex items-center gap-1">
                  <Clock size={14} />{item.recipe.cookingTimeMinutes} мин
                </span>
                <span>{formatDate(item.createdAt)}</span>
              </span>
            </button>
            <button
              type="button"
              class="text-text-muted ease-spring flex w-12 shrink-0 items-center justify-center transition-colors"
              aria-label="Удалить рецепт"
              use:tapPulse
              onclick={() => requestDelete(item)}
            >
              <Trash size={18} />
            </button>
          </div>
        </li>
      {/each}
    </ul>
  {:else if history.items.length > 0}
    <EmptyState title="Ничего не найдено" description="Измените поисковый запрос." />
  {:else}
    <EmptyState title="Пока пусто" description="Сгенерированные рецепты появятся здесь.">
      {#snippet icon()}<HistoryIcon size={28} />{/snippet}
    </EmptyState>
  {/if}

  {#snippet dock()}
    <FloatingDock context="История">
      <Button variant="secondary" class="flex-1" onclick={() => navigation.pop()}>
        <ArrowLeft size={18} />
        Назад
      </Button>
    </FloatingDock>
  {/snippet}
</Screen>
