/**
 * Лёгкая тактильная отдача через WebView-API. На десктопе и в браузере
 * `navigator.vibrate` отсутствует — вызов молча игнорируется.
 */
export function vibrate(pattern: number | number[] = 10): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Вибрация недоступна — не мешаем работе интерфейса.
  }
}

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success';

/** Длительность вибрации для каждого стиля (мс). */
const PATTERNS: Record<HapticStyle, number | number[]> = {
  light: 8,
  medium: 16,
  heavy: 26,
  success: [12, 40, 12]
};

/**
 * Безопасная обёртка над тактильной отдачей. Если в сборке появится
 * Tauri Haptics plugin, здесь достаточно подставить его вызов —
 * вызывающий код не меняется, а фоллбэк остаётся `navigator.vibrate`.
 */
export function impactFeedback(style: HapticStyle = 'light'): void {
  vibrate(PATTERNS[style]);
}
