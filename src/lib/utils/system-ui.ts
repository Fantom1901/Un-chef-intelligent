/**
 * Синхронизация системной обвязки Android (статус-бар и панель навигации)
 * с темой приложения.
 *
 * Нативный слой — Tauri v2 (`@tauri-apps/api`), поэтому вызов идёт через
 * Rust-команду `set_system_theme`, которая дёргает `MainActivity.setSystemTheme`.
 * В обычном браузере и на десктопе `isTauri()` === false — вызов молча
 * пропускается, поэтому веб-сборка не ломается.
 *
 * По аналогии с `haptics.ts`: безопасная обёртка без утечки платформенных деталей.
 */
import { invoke, isTauri } from '@tauri-apps/api/core';

/**
 * Просит нативный слой выставить иконки системных панелей.
 * @param light true — светлая тема (тёмные иконки), false — тёмная (светлые иконки).
 */
export function applySystemTheme(light: boolean): void {
  if (!isTauri()) return;
  // Команда сама no-op на не-Android платформах; ошибку глотаем,
  // чтобы отсутствие нативной поддержки не роняло интерфейс.
  void invoke('set_system_theme', { light }).catch(() => undefined);
}
