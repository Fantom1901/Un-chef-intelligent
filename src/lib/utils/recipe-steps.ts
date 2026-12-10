import type { RecipeResponse, RecipeStep } from '$lib/types/recipe';

/** Дефолтная подпись таймера, если модель не указала `timerLabel`. */
const DEFAULT_TIMER_LABEL = 'Таймер шага';

/**
 * Пытается извлечь длительность временного процесса из текста шага.
 * Поддерживает минуты/секунды/часы, диапазоны («20-25 минут» → нижняя граница)
 * и десятичные значения («1,5 часа» → 5400 сек).
 * Возвращает секунды или `undefined`, если упоминаний времени нет.
 */
export function parseTimerFromText(text: string): number | undefined {
  // Число: целое или десятичное (точка/запятая), возможно диапазон «20-25».
  const number = String.raw`(\d+(?:[.,]\d+)?)`;
  const range = String.raw`(?:\s*[-–—]\s*${number})?`;
  const toSeconds = (value: string, unit: number) => Math.round(Number(value.replace(',', '.')) * unit);

  const minutes = new RegExp(`${number}${range}\\s*(?:мин|минут)`, 'i').exec(text);
  if (minutes) return toSeconds(minutes[1], 60);

  const seconds = new RegExp(`${number}${range}\\s*(?:сек|секунд)`, 'i').exec(text);
  if (seconds) return toSeconds(seconds[1], 1);

  const hours = new RegExp(`${number}${range}\\s*(?:час|часа|часов)`, 'i').exec(text);
  if (hours) return toSeconds(hours[1], 3600);

  return undefined;
}

/**
 * Нормализует один шаг к объекту `RecipeStep`.
 * Обратная совместимость: старые рецепты в истории хранят `steps: string[]`,
 * поэтому голая строка безопасно превращается в `{ text: step }`.
 */
function normalizeStep(raw: unknown): RecipeStep | null {
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return null;
    const step: RecipeStep = { text };
    const parsed = parseTimerFromText(text);
    if (parsed) {
      step.timerSeconds = parsed;
      step.timerLabel = DEFAULT_TIMER_LABEL;
    }
    return step;
  }

  if (raw && typeof raw === 'object') {
    const value = raw as Record<string, unknown>;
    const text = typeof value.text === 'string' ? value.text.trim() : '';
    if (!text) return null;

    const step: RecipeStep = { text };

    if (typeof value.title === 'string' && value.title.trim()) {
      step.title = value.title.trim();
    }
    if (typeof value.timerSeconds === 'number' && value.timerSeconds > 0) {
      step.timerSeconds = Math.round(value.timerSeconds);
    }
    if (typeof value.timerLabel === 'string' && value.timerLabel.trim()) {
      step.timerLabel = value.timerLabel.trim();
    }

    // Страховка: модель забыла указать таймер — пробуем вытащить из текста.
    if (!step.timerSeconds) {
      const parsed = parseTimerFromText(text);
      if (parsed) {
        step.timerSeconds = parsed;
        step.timerLabel ??= DEFAULT_TIMER_LABEL;
      }
    }

    return step;
  }

  return null;
}

/** Безопасно преобразует произвольный массив шагов (строки и/или объекты) в `RecipeStep[]`. */
export function normalizeSteps(raw: unknown): RecipeStep[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeStep).filter((step): step is RecipeStep => step !== null);
}

/**
 * Приводит рецепт, прочитанный из истории (или любого внешнего источника),
 * к актуальной форме: `steps` гарантированно `RecipeStep[]`.
 */
export function normalizeRecipe(recipe: RecipeResponse): RecipeResponse {
  return { ...recipe, steps: normalizeSteps(recipe.steps) };
}
