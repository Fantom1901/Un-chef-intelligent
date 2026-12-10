/**
 * Тема оформления: System / Light / Dark.
 * Режим хранится в localStorage, фактическая тема навешивается на
 * `<html data-theme>` и читается CSS-токенами.
 *
 * Смена темы идёт через единую точку `apply()`: при поддержке
 * View Transitions API экран плавно кросс-фейдится глобально, иначе —
 * синхронизированный CSS-переход на `html.theme-switching *`.
 */
import { applySystemTheme } from '$lib/utils/system-ui';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'leftover-chef:theme';

/** Канвас-цвет для системного фона окна / WebView (см. app.css токены). */
const CANVAS_COLOR: Record<ResolvedTheme, string> = {
  light: '#F7F4EF',
  dark: '#141312'
};

/** Длительность синхронизированного перехода (совпадает с app.css). */
const SWITCH_MS = 260;

class ThemeState {
  mode = $state<ThemeMode>('system');
  /** Системная тема сейчас тёмная? */
  systemDark = $state(false);

  /** Итоговая тема с учётом режима. */
  resolved = $derived<ResolvedTheme>(
    this.mode === 'system' ? (this.systemDark ? 'dark' : 'light') : this.mode
  );

  #media: MediaQueryList | null = null;
  /** Последнее значение, реально применённое к документу. */
  #applied: ResolvedTheme | null = null;
  #fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  #onSystemChange = (event: MediaQueryListEvent) => {
    this.systemDark = event.matches;
    // Смена системной темы тоже анимируется единообразно.
    this.apply();
  };

  /** Читает сохранённый режим и подписывается на системную тему. */
  init() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') this.mode = saved;
    } catch {
      // localStorage недоступен — остаёмся в режиме 'system'.
    }

    this.#media = window.matchMedia('(prefers-color-scheme: dark)');
    this.systemDark = this.#media.matches;
    this.#media.addEventListener('change', this.#onSystemChange);

    // Синхронизируем внутреннее состояние с тем, что уже стоит на <html>
    // (значение выставлено инлайновым скриптом в index.html до отрисовки).
    const initial = document.documentElement.dataset.theme;
    this.#applied = initial === 'dark' || initial === 'light' ? initial : null;

    // Синхронизируем нативные системные панели (Android) с текущей темой при
    // старте: пользователь мог закрыть приложение в светлой теме, а система —
    // в тёмной, поэтому стартовый вызов обязателен.
    applySystemTheme(this.resolved === 'light');
  }

  dispose() {
    this.#media?.removeEventListener('change', this.#onSystemChange);
    if (this.#fallbackTimer !== null) clearTimeout(this.#fallbackTimer);
  }

  set(mode: ThemeMode) {
    this.mode = mode;
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Игнорируем недоступный localStorage.
    }
    this.apply();
  }

  /**
   * Применяет текущую итоговую тему к документу с плавной анимацией.
   * Безопасно вызывать многократно — переход запускается только при
   * фактической смене темы.
   */
  apply() {
    const next = this.resolved;
    if (next === this.#applied) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startViewTransition = document.startViewTransition?.bind(document);

    if (startViewTransition && !prefersReduced) {
      // Гасим индивидуальные transition'ы, чтобы снимки фиксировались
      // в чистом состоянии без наложения промежуточных цветов.
      const root = document.documentElement;
      root.dataset.themeTransitioning = '';
      const transition = startViewTransition(() => {
        this.#applyResolved(next);
      });
      transition.finished.finally(() => {
        delete root.dataset.themeTransitioning;
      });
      this.#applied = next;
      return;
    }

    // Fallback: синхронизированный CSS-переход на html.theme-switching *.
    const root = document.documentElement;
    if (!prefersReduced) {
      root.classList.add('theme-switching');
      if (this.#fallbackTimer !== null) clearTimeout(this.#fallbackTimer);
      this.#fallbackTimer = setTimeout(() => {
        root.classList.remove('theme-switching');
        this.#fallbackTimer = null;
      }, SWITCH_MS);
    }
    this.#applyResolved(next);
    this.#applied = next;
  }

  /** Прямая (без анимации) установка темы + синхронизация системного цвета. */
  #applyResolved(resolved: ResolvedTheme) {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.style.backgroundColor = CANVAS_COLOR[resolved];
    // Дублируем CSS `color-scheme` (см. app.css) инлайном — это надёжный
    // сигнал и для системных элементов WebView (скроллбары, контролы).
    root.style.colorScheme = resolved;

    // Нативные статус-бар и панель навигации Android: светлый фон → тёмные иконки.
    applySystemTheme(resolved === 'light');

    // Синхронизируем системный цвет окна/WebView (активную meta).
    const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
    metas.forEach((meta) => {
      if (meta.media === `(prefers-color-scheme: ${resolved})` || metas.length === 1) {
        meta.content = CANVAS_COLOR[resolved];
      }
    });
  }
}

export const theme = new ThemeState();
