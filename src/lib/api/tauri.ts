import { invoke } from '@tauri-apps/api/core';
import type { AppSettings, RecipeRequest, RecipeResponse } from '$lib/types/recipe';

export const api = {
  getSettings: () => invoke<AppSettings>('get_settings'),
  saveSettings: (settings: AppSettings) => invoke<void>('save_settings', { settings }),
  checkConnection: (settings: AppSettings) => invoke<string>('check_connection', { settings }),
  listModels: (settings: AppSettings) => invoke<string[]>('list_models', { settings }),
  generateRecipe: (request: RecipeRequest) =>
    invoke<RecipeResponse>('generate_recipe', { request })
};
