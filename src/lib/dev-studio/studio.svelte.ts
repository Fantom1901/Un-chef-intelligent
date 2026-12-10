import { recipe } from '$lib/state/recipe.svelte';

/** Вкладки студии: лаборатория анимаций и просмотрщик экранов. */
export type StudioTab = 'animations' | 'screens';

/** Экраны приложения, доступные для изолированного превью. */
export type StudioScreen =
  | 'home'
  | 'cooking'
  | 'recipe'
  | 'recipe-steps'
  | 'history'
  | 'settings'
  | 'add-product';

/** Пресеты размера вьюпорта для превью экранов. */
export type ViewportPreset = 'full' | 'mobile-sm' | 'mobile-lg' | 'tablet';

/** Быстрые сценарии состояния активного экрана. */
export type ScenarioId =
  | 'default'
  | 'loading'
  | 'error'
  | 'short'
  | 'longgrid'
  | 'from-history'
  | 'empty'
  | 'filled';

/** Сценарий по умолчанию для каждого экрана. */
export const DEFAULT_SCENARIOS: Record<StudioScreen, ScenarioId> = {
  home: 'default',
  cooking: 'loading',
  recipe: 'short',
  'recipe-steps': 'short',
  history: 'empty',
  settings: 'default',
  'add-product': 'default'
};

/**
 * Состояние Dev-студии. Живёт только в dev-сборке: импортируется исключительно
 * из `src/lib/dev-studio/`, который вырезается из продакшн-бандла (см. `App.svelte`).
 */
class StudioState {
  /** Открыта ли студия (панель поверх приложения). */
  isOpen = $state(false);
  /** Свёрнута ли панель в мини-кнопку «глаз», чтобы не перекрывать UI. */
  isCollapsed = $state(false);
  activeTab = $state<StudioTab>('animations');
  activeScreen = $state<StudioScreen>('home');
  /** Пресет состояния для выбранного экрана. */
  screenScenario = $state<ScenarioId>('default');
  viewportPreset = $state<ViewportPreset>('full');
  /** Имитация системных отступов (чёлка / home-indicator) на десктопе. */
  simulateSafeArea = $state(false);

  open() {
    this.isOpen = true;
    this.#syncPreview();
  }

  close() {
    this.isOpen = false;
    this.isCollapsed = false;
    this.#syncPreview();
  }

  toggle() {
    this.isOpen = !this.isOpen;
    if (!this.isOpen) this.isCollapsed = false;
    this.#syncPreview();
  }

  collapse() {
    this.isCollapsed = true;
  }

  expand() {
    this.isCollapsed = false;
  }

  setTab(tab: StudioTab) {
    this.activeTab = tab;
    this.#syncPreview();
  }

  setScreen(screen: StudioScreen) {
    this.activeScreen = screen;
    this.screenScenario = DEFAULT_SCENARIOS[screen];
  }

  setScenario(scenario: ScenarioId) {
    this.screenScenario = scenario;
  }

  setViewport(preset: ViewportPreset) {
    this.viewportPreset = preset;
  }

  toggleSafeArea() {
    this.simulateSafeArea = !this.simulateSafeArea;
  }

  /**
   * Замораживает сайд-эффекты (LLM/Tauri), пока открыта вкладка «Экраны».
   * Выставляется ДО монтирования превью, чтобы `CookingLoaderView.onMount`
   * не запустил реальную генерацию.
   */
  #syncPreview() {
    recipe.previewMode = this.isOpen && this.activeTab === 'screens';
  }
}

export const studio = new StudioState();

