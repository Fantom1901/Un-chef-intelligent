import { api } from '$lib/api/tauri';
import { insertRecipe } from '$lib/api/db';
import { ingredients } from '$lib/state/ingredients.svelte';
import { history } from '$lib/state/history.svelte';
import { normalizeRecipe } from '$lib/utils/recipe-steps';
import type { RecipeRequest, RecipeResponse } from '$lib/types/recipe';

export type RecipeSource = 'generated' | 'history';

/**
 * Состояние генерации рецепта. Бизнес-логика провайдера остаётся в Rust
 * (`generate_recipe`), здесь — только оркестрация UI-потока:
 * HomeView → CookingLoaderView → RecipeView.
 */
class RecipeState {
  status = $state<'idle' | 'loading' | 'ready' | 'error'>('idle');
  /** Последний сгенерированный рецепт. */
  recipe = $state<RecipeResponse | null>(null);
  /** Рецепт, открытый на экране просмотра (сгенерированный или из истории). */
  viewing = $state<RecipeResponse | null>(null);
  source = $state<RecipeSource>('generated');
  error = $state<string | null>(null);
  /**
   * Режим превью Dev-студии: замораживает реальные запросы к LLM/Tauri.
   * Пока включён, `generate()` не трогает backend и оставляет моковый статус.
   */
  previewMode = $state(false);

  /** Пожелания к блюду (необязательные поля `RecipeRequest`). */
  servings = $state<number | null>(null);
  notes = $state('');

  #generation = 0;

  buildRequest(): RecipeRequest {
    const request: RecipeRequest = { ingredients: ingredients.selectedNames };
    if (this.servings && this.servings > 0) request.servings = this.servings;
    const trimmed = this.notes.trim();
    if (trimmed) request.notes = trimmed;
    return request;
  }

  /** Запускает генерацию. «Поздние» ответы отменённых запросов игнорируются. */
  async generate() {
    if (this.previewMode) return; // превью: не дёргаем backend, оставляем моковый статус
    const token = ++this.#generation;
    this.status = 'loading';
    this.error = null;
    this.recipe = null;

    const request = this.buildRequest();
    try {
      const result = await api.generateRecipe(request);
      if (token !== this.#generation) return;
      this.recipe = normalizeRecipe(result);
      this.status = 'ready';
      try {
        await insertRecipe(request, result);
        void history.load();
      } catch {
        // История недоступна (веб-режим) — рецепт всё равно показываем.
      }
    } catch (e) {
      if (token !== this.#generation) return;
      this.error = String(e);
      this.status = 'error';
    }
  }

  /** Отменяет текущую генерацию. */
  cancel() {
    this.#generation++;
    this.status = 'idle';
  }

  /** Открывает сохранённый рецепт на экране просмотра. */
  openFromHistory(saved: RecipeResponse) {
    this.viewing = normalizeRecipe(saved);
    this.source = 'history';
  }

  /** Полный сброс перед новым заходом в поток генерации. */
  reset() {
    this.#generation++;
    this.status = 'idle';
    this.error = null;
    this.recipe = null;
    this.viewing = null;
    this.source = 'generated';
  }
}

export const recipe = new RecipeState();
