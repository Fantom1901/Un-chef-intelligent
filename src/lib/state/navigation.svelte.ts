/** Полноэкранные состояния приложения (без модалок и шторок). */
export type ViewId =
  | 'home'
  | 'cooking'
  | 'recipe'
  | 'recipe-steps'
  | 'history'
  | 'settings'
  | 'add-product';

/**
 * Навигация как стек полноэкранных вьюх. Поддерживает системную кнопку
 * «назад» через `history.pushState` + `popstate` (Android back / браузер).
 */
class NavigationState {
  stack = $state<ViewId[]>(['home']);
  /** Экранная клавиатура открыта — плавающий док прячется. */
  keyboardOpen = $state(false);

  #historyPushed = false;

  get current(): ViewId {
    return this.stack[this.stack.length - 1];
  }

  /** Открывает вьюху поверх текущей. */
  push(view: ViewId) {
    if (this.current === view) return;
    this.stack = [...this.stack, view];
    this.#pushHistory();
  }

  /** Заменяет текущую вьюху без роста стека (loader → recipe). */
  replace(view: ViewId) {
    if (this.current === view) return;
    this.stack = [...this.stack.slice(0, -1), view];
    this.#pushHistory();
  }

  /** Возвращает на предыдущую вьюху. */
  pop() {
    if (this.stack.length <= 1) return;
    if (this.#historyPushed) {
      try {
        window.history.back();
        return;
      } catch {
        // history API недоступен — снимаем вьюху со своего стека.
      }
    }
    this.stack = this.stack.slice(0, -1);
  }

  /**
   * Сбрасывает стек до единственной вьюхи (по умолчанию — главный экран).
   * Используется для мгновенного выхода из пошаговой готовки.
   */
  reset(view: ViewId = 'home') {
    if (this.stack.length === 1 && this.stack[0] === view) return;
    this.stack = [view];
    this.#pushHistory();
  }

  #pushHistory() {
    try {
      this.#historyPushed = true;
      window.history.pushState({ chefDepth: this.stack.length }, '');
    } catch {
      // history API недоступен — работаем только со своим стеком.
    }
  }

  #onPop = () => {
    if (this.stack.length > 1) this.stack = this.stack.slice(0, -1);
  };

  /** Слушает «назад» (Android back / кнопка браузера). Возвращает отписку. */
  watchBack(): () => void {
    try {
      window.addEventListener('popstate', this.#onPop);
    } catch {
      return () => {};
    }
    return () => window.removeEventListener('popstate', this.#onPop);
  }

  /**
   * Определяет экранную клавиатуру по сжатию visualViewport относительно
   * максимальной высоты, виденной с момента старта (работает и при adjustResize).
   * Возвращает функцию отписки.
   */
  watchKeyboard(): () => void {
    const vv = window.visualViewport;
    if (!vv) return () => {};

    let baseline = vv.height;

    const isTextInputFocused = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || (el as HTMLElement).isContentEditable;
    };

    const update = () => {
      // Если ни одно поле ввода не в фокусе — это обычный ресайз окна на десктопе,
      // обновляем базовую высоту и НИКОГДА не прячем док.
      if (!isTextInputFocused()) {
        baseline = vv.height;
        this.keyboardOpen = false;
        return;
      }

      baseline = Math.max(baseline, vv.height);
      this.keyboardOpen = vv.height < baseline * 0.75;
    };

    const resetBaseline = () => {
      baseline = vv.height;
      this.keyboardOpen = false;
    };

    vv.addEventListener('resize', update);
    window.addEventListener('focusin', update);
    window.addEventListener('focusout', resetBaseline);
    window.addEventListener('orientationchange', resetBaseline);

    return () => {
      vv.removeEventListener('resize', update);
      window.removeEventListener('focusin', update);
      window.removeEventListener('focusout', resetBaseline);
      window.removeEventListener('orientationchange', resetBaseline);
    };
  }
}

export const navigation = new NavigationState();
