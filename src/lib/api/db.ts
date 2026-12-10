/**
 * Обёртка над `@tauri-apps/plugin-sql` — единственное на фронтенде место работы
 * с SQLite (кроме настроек, которые живут в `tauri-plugin-store`).
 *
 * Схема создаётся миграциями на Rust-стороне (`src-tauri/src/commands/db.rs`),
 * база предзагружается через `plugins.sql.preload` в `tauri.conf.json`.
 * Строки возвращаются в snake_case (как в SQLite) — маппим в camelCase-типы.
 */

import Database from '@tauri-apps/plugin-sql';
import type { Ingredient, RecipeRequest, RecipeResponse, SavedRecipe } from '$lib/types/recipe';
import { normalizeRecipe } from '$lib/utils/recipe-steps';

/** Должен совпадать с `DB_URL` в `src-tauri/src/commands/db.rs`. */
const DB_URL = 'sqlite:leftover_chef.db';

/** Строка таблицы `custom_products`. */
interface CustomProductRow {
  id: number;
  name: string;
  emoji: string;
  created_at: string;
}

/** Строка таблицы `recipes`. */
interface RecipeRow {
  id: number;
  created_at: string;
  title: string;
  request_json: string;
  recipe_json: string;
}

let dbPromise: Promise<Database> | null = null;

/** Единое соединение на всё приложение (ленивое). */
function getDb(): Promise<Database> {
  dbPromise ??= Database.load(DB_URL);
  return dbPromise;
}

/* ------------------------------ Свои продукты ------------------------------ */

const CUSTOM_PREFIX = 'custom-';

/** Стабильный строковый id `Ingredient` для числового id из SQLite. */
function customProductId(dbId: number): string {
  return `${CUSTOM_PREFIX}${dbId}`;
}

/** Достаёт числовой id из строкового; `null` для несохранённых (fallback) продуктов. */
function parseCustomProductId(id: string): number | null {
  if (!id.startsWith(CUSTOM_PREFIX)) return null;
  const value = Number(id.slice(CUSTOM_PREFIX.length));
  return Number.isInteger(value) ? value : null;
}

/** Продукты, добавленные пользователем (от старых к новым). */
export async function getCustomProducts(): Promise<Ingredient[]> {
  const db = await getDb();
  const rows = await db.select<CustomProductRow[]>(
    'SELECT id, name, emoji, created_at FROM custom_products ORDER BY created_at ASC, id ASC'
  );
  return rows.map((row) => ({
    id: customProductId(row.id),
    name: row.name,
    emoji: row.emoji,
    category: 'other' as const,
    isCustom: true
  }));
}

/** Вставляет продукт и возвращает готовый `Ingredient` с id из БД. */
export async function insertCustomProduct(name: string, emoji = '🍽️'): Promise<Ingredient> {
  const db = await getDb();
  const trimmed = name.trim();
  const result = await db.execute('INSERT INTO custom_products (name, emoji) VALUES ($1, $2)', [
    trimmed,
    emoji
  ]);
  const id = result.lastInsertId;
  if (id == null) throw new Error('SQLite не вернул id нового продукта');
  return { id: customProductId(id), name: trimmed, emoji, category: 'other', isCustom: true };
}

/** Удаляет продукт по строковому id. Нет-op для продуктов «только в памяти». */
export async function deleteCustomProduct(id: string): Promise<void> {
  const dbId = parseCustomProductId(id);
  if (dbId == null) return;
  const db = await getDb();
  await db.execute('DELETE FROM custom_products WHERE id = $1', [dbId]);
}

/* --------------------------------- История -------------------------------- */

/** Сохранённые рецепты, новые сверху. */
export async function getRecipes(): Promise<SavedRecipe[]> {
  const db = await getDb();
  const rows = await db.select<RecipeRow[]>(
    'SELECT id, created_at, title, request_json, recipe_json FROM recipes ORDER BY created_at DESC, id DESC'
  );
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    request: JSON.parse(row.request_json) as RecipeRequest,
    // Старые записи могут хранить `steps: string[]` — нормализуем к `RecipeStep[]`.
    recipe: normalizeRecipe(JSON.parse(row.recipe_json) as RecipeResponse)
  }));
}

/** Сохраняет пару «запрос → рецепт» в историю и возвращает готовую запись. */
export async function insertRecipe(
  request: RecipeRequest,
  recipe: RecipeResponse
): Promise<SavedRecipe> {
  const db = await getDb();
  const result = await db.execute(
    'INSERT INTO recipes (title, request_json, recipe_json) VALUES ($1, $2, $3)',
    [recipe.title, JSON.stringify(request), JSON.stringify(recipe)]
  );
  const id = result.lastInsertId;
  if (id == null) throw new Error('SQLite не вернул id сохранённого рецепта');

  const rows = await db.select<{ created_at: string }[]>(
    'SELECT created_at FROM recipes WHERE id = $1',
    [id]
  );
  return { id, createdAt: rows[0]?.created_at ?? new Date().toISOString(), request, recipe };
}

/** Удаляет одну запись истории. */
export async function deleteRecipe(id: number): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM recipes WHERE id = $1', [id]);
}

/** Полностью очищает историю. */
export async function clearHistory(): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM recipes');
}
