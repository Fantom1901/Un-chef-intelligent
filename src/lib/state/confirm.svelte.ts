/**
 * Полноэкранные подтверждения (замена модальных диалогов).
 * `ConfirmView` рендерится поверх стека вьюх и вызывает `onConfirm`.
 */
export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Опасное действие (удаление) — кнопка подтверждения красная. */
  destructive?: boolean;
  onConfirm: () => void;
}

class ConfirmState {
  options = $state<ConfirmOptions | null>(null);

  ask(options: ConfirmOptions) {
    this.options = options;
  }

  close() {
    this.options = null;
  }

  accept() {
    const pending = this.options;
    this.options = null;
    pending?.onConfirm();
  }
}

export const confirm = new ConfirmState();
