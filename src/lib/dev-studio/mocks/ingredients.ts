import { ingredients } from '$lib/state/ingredients.svelte';

/**
 * Быстро выбирает первые `count` продуктов из каталога.
 * Удобно для превью `HomeView` / `CookingLoaderView` без ручного тапанья.
 */
export function fillSelection(count = 8): void {
  const ids = ingredients.catalog.slice(0, count).map((item) => item.id);
  ingredients.selectedIds = ids;
}

/** Полностью очищает выбранные продукты. */
export function clearSelection(): void {
  ingredients.selectedIds = [];
}

