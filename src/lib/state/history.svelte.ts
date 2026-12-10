import { clearHistory, deleteRecipe, getRecipes } from '$lib/api/db';
import type { SavedRecipe } from '$lib/types/recipe';

class HistoryState {
  items = $state<SavedRecipe[]>([]);
  loading = $state(false);
  loaded = $state(false);
  error = $state<string | null>(null);

  async load() {
    this.loading = true;
    try {
      this.items = await getRecipes();
      this.error = null;
    } catch (e) {
      this.error = String(e);
    } finally {
      this.loading = false;
      this.loaded = true;
    }
  }

  async remove(id: number) {
    try {
      await deleteRecipe(id);
    } catch {
      // В веб-режиме (без Tauri) БД недоступна — просто убираем из списка.
    }
    this.items = this.items.filter((item) => item.id !== id);
  }

  async clear() {
    try {
      await clearHistory();
    } catch {
      // См. комментарий в `remove`.
    }
    this.items = [];
  }
}

export const history = new HistoryState();
