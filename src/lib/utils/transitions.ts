import { cubicOut } from 'svelte/easing';

/**
 * Пружинная кривая с лёгким overshoot (аналог
 * `stiffness: 300, damping: 28` из физических анимаций).
 */
export function springEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -10 * t) * Math.cos(t * Math.PI * 1.55);
}

export interface ViewTransitionParams {
  duration?: number;
}

/** Вход полноэкранной вьюхи: лёгкий подъём + масштаб (GPU-only). */
export function viewIn(_node: Element, { duration = 340 }: ViewTransitionParams = {}) {
  return {
    duration,
    easing: springEase,
    css: (t: number) =>
      `opacity:${t.toFixed(4)};` +
      `transform:translate3d(0,${((1 - t) * 18).toFixed(2)}px,0) scale(${(0.985 + 0.015 * t).toFixed(4)})`
  };
}

/** Выход полноэкранной вьюхи: сжатие до 0.96 и растворение. */
export function viewOut(_node: Element, { duration = 260 }: ViewTransitionParams = {}) {
  return {
    duration,
    easing: cubicOut,
    css: (t: number) =>
      `opacity:${t.toFixed(4)};` +
      `transform:translate3d(0,${((1 - t) * -14).toFixed(2)}px,0) scale(${(0.96 + 0.04 * t).toFixed(4)})`
  };
}
