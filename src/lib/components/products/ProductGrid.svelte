<script lang="ts">
  import Search from 'lucide-svelte/icons/search';
  import ProductCard from './ProductCard.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import { ingredients } from '$lib/state/ingredients.svelte';
  import { confirm } from '$lib/state/confirm.svelte';
  import type { Ingredient, IngredientCategory } from '$lib/types/recipe';

  let {
    query = '',
    category = 'all'
  }: {
    query?: string;
    category?: IngredientCategory | 'all';
  } = $props();

  const visible = $derived(
    ingredients.catalog.filter((item) => {
      const matchesCategory = category === 'all' || item.category === category;
      const matchesQuery = item.name.toLowerCase().includes(query.trim().toLowerCase());
      return matchesCategory && matchesQuery;
    })
  );

  function requestDelete(ingredient: Ingredient) {
    confirm.ask({
      title: 'Удалить продукт?',
      description: `«${ingredient.name}» пропадёт из вашего списка продуктов.`,
      confirmLabel: 'Удалить',
      destructive: true,
      onConfirm: () => void ingredients.removeCustom(ingredient.id)
    });
  }
</script>

{#if visible.length > 0}
  <div
    class="grid auto-rows-fr grid-cols-2 items-stretch gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 lg:gap-3.5 xl:grid-cols-6"
  >
    {#each visible as item, i (item.id)}
      <ProductCard
        ingredient={item}
        selected={ingredients.isSelected(item.id)}
        index={i}
        onToggle={(id) => ingredients.toggle(id)}
        onLongPress={requestDelete}
      />
    {/each}
  </div>
{:else}
  <EmptyState title="Ничего не найдено" description="Измените запрос или выберите другую категорию.">
    {#snippet icon()}<Search size={28} />{/snippet}
  </EmptyState>
{/if}
