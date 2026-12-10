/**
 * Доменные типы приложения. Зеркалятся в `src-tauri/src/models.rs`
 * (serde, `rename_all = "camelCase"`). При изменении правь оба файла.
 */

export type IngredientCategory =
  | 'vegetables'
  | 'fruits'
  | 'meat'
  | 'fish'
  | 'dairy'
  | 'grains'
  | 'pantry'
  | 'other';

/** Продукт в сетке выбора (встроенный или добавленный пользователем). */
export interface Ingredient {
  id: string;
  name: string;
  emoji: string;
  category: IngredientCategory;
  isCustom: boolean;
}

/** Запрос на генерацию рецепта, уходит в Rust-команду `generate_recipe`. */
export interface RecipeRequest {
  /** Названия выбранных продуктов. */
  ingredients: string[];
  servings?: number;
  /** Свободные пожелания: «без глютена», «быстро» и т.п. */
  notes?: string;
}

/**
 * Один шаг приготовления. Показывается на отдельном полноэкранном слайде,
 * поэтому хранит короткий заголовок и, при наличии временного процесса, таймер.
 */
export interface RecipeStep {
  /** Короткий заголовок этапа (2-4 слова), напр. «Нарезка овощей». */
  title?: string;
  /** Подробное описание действия. */
  text: string;
  /** Длительность временного процесса в секундах (варка, жарка, настой и т.п.). */
  timerSeconds?: number;
  /** Короткая подпись для таймера, напр. «Тушение рагу». */
  timerLabel?: string;
}

/** Строго структурированный рецепт, который возвращает LLM. */
export interface RecipeResponse {
  title: string;
  cookingTimeMinutes: number;
  /** Какие из имеющихся продуктов использованы. */
  usedIngredients: string[];
  /** Что нужно докупить. */
  missingIngredients: string[];
  steps: RecipeStep[];
  chefTip: string;
}

/** Запись в истории (таблица `recipes` в SQLite). */
export interface SavedRecipe {
  id: number;
  createdAt: string;
  request: RecipeRequest;
  recipe: RecipeResponse;
}

/** Режим работы ИИ: «бесплатно из коробки» или «свой API-ключ». */
export type AiMode = 'free' | 'byok';

/** Настройки LLM-провайдера (tauri-plugin-store, файл `settings.json`). */
export interface AppSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
  /** Активный режим: `free` — шлюз Pollinations, `byok` — свой ключ. */
  aiMode: AiMode;
}

/** Константы бесплатного режима (шлюз Pollinations, OpenAI-compatible Classic API). */
export const FREE_BASE_URL = 'https://text.pollinations.ai/openai/v1';
export const FREE_MODEL = 'openai';
export const FREE_API_KEY = 'free-pollinations';

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  aiMode: 'free'
};

/** Быстрый пресет BYOK-провайдера для сегмента «Свой API-ключ». */
export interface ProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  /** Короткая подсказка под чипом (необязательно). */
  hint?: string;
}

/** Пресеты без VPN в РФ. */
export const PRESETS_RU: ProviderPreset[] = [
  {
    id: 'pollinations',
    label: 'Pollinations (API Key)',
    baseUrl: 'https://gen.pollinations.ai/v1',
    model: 'openai',
    hint: 'Бесплатный ключ выдаётся по квестам на enter.pollinations.ai — без карты'
  },
  { id: 'aitunnel', label: 'AITUNNEL', baseUrl: 'https://api.aitunnel.ru/v1', model: 'gpt-4o-mini' },
  { id: 'proxyapi', label: 'ProxyAPI', baseUrl: 'https://api.proxyapi.ru/v1', model: 'gpt-4o-mini' },
  {
    id: 'routerai',
    label: 'RouterAI',
    baseUrl: 'https://routerai.ru/api/v1',
    model: 'openai/gpt-4o-mini'
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat'
  }
];

/** Зарубежные провайдеры (через VPN). */
export const PRESETS_INTL: ProviderPreset[] = [
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  {
    id: 'gemini',
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    model: 'gemini-2.5-flash'
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.5-flash'
  },
  {
    id: 'groq',
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile'
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1/',
    model: 'claude-3-5-haiku-latest'
  }
];

export type TabId = 'products' | 'history' | 'settings';
