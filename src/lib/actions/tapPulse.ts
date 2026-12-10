/**
 * Единый тактильный импульс нажатия для кнопок и кликабельных элементов.
 *
 * Зачем: на мобильном WebView (Android) быстрый тап длится 40–80 мс, и
 * прерываемое масштабирование через `:active` / `active:scale-*` не успевает
 * дойти до целевого значения — элемент сжимается на 1–2 кадра и возвращается,
 * что визуально выглядит как «дёрганый рывок».
 *
 * Решение: вместо `:active` при клике запускается завершённая CSS-анимация
 * (`@keyframes tap-pulse-a` / `tap-pulse-b` в `src/app.css`), которая всегда
 * доигрывает до конца. Классы чередуются, поэтому повторный быстрый клик
 * мгновенно перезапускает импульс, а `animationend` снимает класс, чтобы
 * `transform: scale(1)` не «залипал» от `animation-fill-mode: both`.
 *
 * Использование:
 * ```svelte
 * <button use:tapPulse onclick={...}>…</button>
 * ```
 *
 * @param node     Кликабельный элемент (обычно `<button>`).
 * @param enabled  `false` — импульс выключен (например, вне мобильного контекста).
 */
export function tapPulse(node: HTMLElement, enabled = true) {
  const PULSE_CLASSES = ['tap-pulse-a', 'tap-pulse-b'] as const;

  let active = enabled;
  let index = 0;

  /** Элемент в состоянии `disabled` импульс не запускает. */
  function isDisabled(): boolean {
    return (
      !active ||
      (node as HTMLButtonElement).disabled === true ||
      node.getAttribute('aria-disabled') === 'true'
    );
  }

  function clearPulse(): void {
    node.classList.remove(...PULSE_CLASSES);
    node.removeEventListener('animationend', onAnimationEnd);
  }

  function onAnimationEnd(event: AnimationEvent): void {
    // Игнорируем всплывающие animationend от вложенных элементов.
    if (event.target !== node) return;
    // Реагируем только на собственный импульс.
    if (!event.animationName.includes('tap-pulse')) return;
    clearPulse();
  }

  function onClick(): void {
    if (isDisabled()) return;

    // Снимаем оба класса, затем ставим чередующийся — гарантированный перезапуск.
    node.classList.remove(...PULSE_CLASSES);
    // Принудительный reflow сбрасывает keyframes, чтобы анимация началась заново.
    void node.offsetWidth;
    node.classList.add(PULSE_CLASSES[index]);
    index = (index + 1) % PULSE_CLASSES.length;
    node.addEventListener('animationend', onAnimationEnd);
  }

  node.addEventListener('click', onClick);

  return {
    update(next: boolean) {
      active = next;
      if (!active) clearPulse();
    },
    destroy() {
      node.removeEventListener('click', onClick);
      clearPulse();
    }
  };
}
