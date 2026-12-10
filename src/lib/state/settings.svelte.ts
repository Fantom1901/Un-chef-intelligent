import { api } from '$lib/api/tauri';
import { DEFAULT_SETTINGS, type AiMode, type AppSettings } from '$lib/types/recipe';

class SettingsState {
  apiKey = $state(DEFAULT_SETTINGS.apiKey);
  baseUrl = $state(DEFAULT_SETTINGS.baseUrl);
  model = $state(DEFAULT_SETTINGS.model);
  /** Активный режим ИИ: `free` — из коробки, `byok` — свой ключ. */
  aiMode = $state<AiMode>(DEFAULT_SETTINGS.aiMode);

  loaded = $state(false);
  saving = $state(false);
  error = $state<string | null>(null);

  checking = $state(false);
  checkMessage = $state<string | null>(null);
  checkOk = $state(false);

  readonly isFree = $derived(this.aiMode === 'free');

  /**
   * Готовность к генерации. В `free` режим всегда готов (ключ не нужен);
   * в `byok` требуются заполненные Base URL, API-ключ и модель.
   */
  isConfigured = $derived(
    this.isFree ||
      (this.apiKey.trim() !== '' && this.baseUrl.trim() !== '' && this.model.trim() !== '')
  );

  snapshot(): AppSettings {
    return {
      apiKey: this.apiKey,
      baseUrl: this.baseUrl,
      model: this.model,
      aiMode: this.aiMode
    };
  }

  async load() {
    try {
      const s = await api.getSettings();
      this.apiKey = s.apiKey;
      this.baseUrl = s.baseUrl;
      this.model = s.model;
      this.aiMode = s.aiMode === 'byok' ? 'byok' : 'free';
      this.error = null;
    } catch (e) {
      this.error = String(e);
    } finally {
      this.loaded = true;
    }
  }

  /** Переключает режим, не трогая сохранённые BYOK-поля. */
  setMode(mode: AiMode) {
    this.aiMode = mode;
    this.error = null;
    this.checkMessage = null;
  }

  async save() {
    this.saving = true;
    try {
      await api.saveSettings(this.snapshot());
      this.error = null;
    } catch (e) {
      this.error = String(e);
    } finally {
      this.saving = false;
    }
  }

  /** Пробует подключиться к провайдеру текущими (возможно несохранёнными) значениями. */
  async check() {
    this.checking = true;
    this.checkMessage = null;
    try {
      this.checkMessage = await api.checkConnection(this.snapshot());
      this.checkOk = true;
    } catch (e) {
      this.checkMessage = String(e);
      this.checkOk = false;
    } finally {
      this.checking = false;
    }
  }

  /**
   * Возвращает поля к значениям по умолчанию (сохранение — отдельно, кнопкой).
   * Режим не сбрасываем: пользователь остаётся там, где был.
   */
  reset() {
    this.apiKey = DEFAULT_SETTINGS.apiKey;
    this.baseUrl = DEFAULT_SETTINGS.baseUrl;
    this.model = DEFAULT_SETTINGS.model;
    this.error = null;
    this.checkMessage = null;
  }
}

export const settings = new SettingsState();
