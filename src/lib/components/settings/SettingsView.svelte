<script lang="ts">
  import type { Component } from 'svelte';
  import Save from 'lucide-svelte/icons/save';
  import Eye from 'lucide-svelte/icons/eye';
  import EyeOff from 'lucide-svelte/icons/eye-off';
  import Plug from 'lucide-svelte/icons/plug';
  import RotateCcw from 'lucide-svelte/icons/rotate-ccw';
  import Monitor from 'lucide-svelte/icons/monitor';
  import Sun from 'lucide-svelte/icons/sun';
  import Moon from 'lucide-svelte/icons/moon';
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import Sparkles from 'lucide-svelte/icons/sparkles';
  import KeyRound from 'lucide-svelte/icons/key-round';
  import Screen from '$lib/components/layout/Screen.svelte';
  import FloatingDock from '$lib/components/layout/FloatingDock.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import { api } from '$lib/api/tauri';
  import { settings } from '$lib/state/settings.svelte';
  import { theme, type ThemeMode } from '$lib/state/theme.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { tapPulse } from '$lib/actions/tapPulse';
  import {
    PRESETS_INTL,
    PRESETS_RU,
    type AiMode,
    type ProviderPreset
  } from '$lib/types/recipe';

  const inputClass =
    'border-border-subtle bg-bg-card text-text-primary placeholder:text-text-muted focus:border-accent-border h-12 w-full rounded-2xl border px-4 text-base outline-none transition-colors';

  // lucide-svelte экспортирует иконки как компоненты, поэтому типизируем свободно.
  const themeOptions: { id: ThemeMode; label: string; icon: Component<any> }[] = [
    { id: 'system', label: 'Системная', icon: Monitor as unknown as Component<any> },
    { id: 'light', label: 'Светлая', icon: Sun as unknown as Component<any> },
    { id: 'dark', label: 'Тёмная', icon: Moon as unknown as Component<any> }
  ];

  const modeOptions: { id: AiMode; label: string; icon: Component<any> }[] = [
    { id: 'free', label: 'Бесплатно', icon: Sparkles as unknown as Component<any> },
    { id: 'byok', label: 'Свой API-ключ', icon: KeyRound as unknown as Component<any> }
  ];

  let showKey = $state(false);
  let models = $state<string[]>([]);
  let loadingModels = $state(false);
  let modelsError = $state<string | null>(null);

  /** Активный пресет по совпадению Base URL (нормализуем хвостовой слэш). */
  const normalizeUrl = (value: string) => value.trim().replace(/\/+$/, '');
  const activePresetId = $derived(
    [...PRESETS_RU, ...PRESETS_INTL].find(
      (p) => normalizeUrl(p.baseUrl) === normalizeUrl(settings.baseUrl)
    )?.id ?? null
  );

  function applyPreset(preset: ProviderPreset) {
    settings.baseUrl = preset.baseUrl;
    settings.model = preset.model;
    models = [];
    modelsError = null;
  }

  async function loadModels() {
    loadingModels = true;
    modelsError = null;
    try {
      models = await api.listModels(settings.snapshot());
    } catch (e) {
      modelsError = String(e);
    } finally {
      loadingModels = false;
    }
  }
</script>

<Screen
  title="Настройки"
  subtitle="Провайдер LLM и оформление. Данные хранятся только на устройстве"
>
  <div class="flex flex-col gap-6">
    <!-- Оформление: System / Light / Dark -->
    <div class="flex flex-col gap-2">
      <span class="text-text-muted text-[12px] font-bold tracking-wider uppercase">Оформление</span>
      <div class="border-border-subtle bg-bg-surface flex gap-1 rounded-2xl border p-1">
        {#each themeOptions as option (option.id)}
          <button
            type="button"
            class="ease-spring flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-200
              {theme.mode === option.id
              ? 'bg-bg-card text-text-primary card-shadow'
              : 'text-text-secondary'}"
            aria-pressed={theme.mode === option.id}
            use:tapPulse
            onclick={() => theme.set(option.id)}
          >
            <option.icon size={16} />
            {option.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Режим ИИ: Бесплатно / Свой API-ключ -->
    <div class="flex flex-col gap-2">
      <span class="text-text-muted text-[12px] font-bold tracking-wider uppercase">Режим ИИ</span>
      <div class="border-border-subtle bg-bg-surface flex gap-1 rounded-2xl border p-1">
        {#each modeOptions as option (option.id)}
          <button
            type="button"
            class="ease-spring flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-200
              {settings.aiMode === option.id
              ? 'bg-bg-card text-text-primary card-shadow'
              : 'text-text-secondary'}"
            aria-pressed={settings.aiMode === option.id}
            use:tapPulse
            onclick={() => settings.setMode(option.id)}
          >
            <option.icon size={16} />
            {option.label}
          </button>
        {/each}
      </div>
    </div>

    {#if settings.isFree}
      <!-- Бесплатный режим: работает из коробки, без ключей -->
      <div
        class="border-border-subtle bg-bg-card flex flex-col gap-3 rounded-[22px] border p-5 shadow-sm"
      >
        <div class="flex items-start gap-3">
          <span
            class="bg-accent-tint text-accent-primary flex size-10 shrink-0 items-center justify-center rounded-full"
          >
            <Sparkles size={20} />
          </span>
          <div>
            <p class="text-text-primary text-base font-bold">Работает сразу из коробки</p>
            <p class="text-text-secondary mt-1 text-sm leading-relaxed">
              Приложение использует открытый шлюз <span class="font-semibold">Pollinations.ai</span>
              — без регистрации, VPN и ввода ключей.
            </p>
          </div>
        </div>

        <p class="text-text-muted text-xs leading-relaxed">
          Бесплатный шлюз позволяет до <span class="font-semibold">1 запроса в 45 секунд</span> и
          может быть перегружен. Для мгновенной работы без лимитов и выбора любых моделей
          переключитесь на <span class="text-text-secondary font-semibold">«Свой API-ключ»</span>.
        </p>

        <div class="flex flex-col gap-2">
          {#if settings.checkMessage}
            <p class="text-sm {settings.checkOk ? 'text-fresh-badge' : 'text-red-500'}">
              {settings.checkMessage}
            </p>
          {/if}
          <Button
            type="button"
            variant="secondary"
            class="w-full"
            disabled={settings.checking}
            onclick={() => void settings.check()}
          >
            <Plug size={18} />
            {settings.checking ? 'Проверка…' : 'Проверить соединение'}
          </Button>
        </div>
      </div>
    {:else}
      <form
        class="flex flex-col gap-4"
        onsubmit={(event) => {
          event.preventDefault();
          void settings.save();
        }}
      >
        <!-- Быстрые пресеты провайдеров -->
        <div class="flex flex-col gap-3">
          <span class="text-text-secondary text-xs font-semibold">Быстрый выбор провайдера</span>

          <div class="flex flex-col gap-2">
            <span class="text-text-muted text-[11px] font-bold tracking-wider uppercase"
              >Без VPN в РФ</span
            >
            <div class="flex flex-wrap items-center gap-2">
              {#each PRESETS_RU as preset (preset.id)}
                <button
                  type="button"
                  class="border-border-subtle rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-200
                    {activePresetId === preset.id
                    ? 'bg-accent-primary border-accent-primary text-white'
                    : 'bg-bg-card text-text-secondary'}"
                  aria-pressed={activePresetId === preset.id}
                  use:tapPulse
                  onclick={() => applyPreset(preset)}
                >
                  {preset.label}
                </button>
              {/each}
            </div>
            {#each PRESETS_RU as preset (preset.id)}
              {#if preset.hint && activePresetId === preset.id}
                <p class="text-text-muted text-[11px] leading-relaxed">{preset.hint}</p>
              {/if}
            {/each}
          </div>

          <div class="flex flex-col gap-2">
            <span class="text-text-muted text-[11px] font-bold tracking-wider uppercase"
              >Зарубежные (через VPN)</span
            >
            <div class="flex flex-wrap items-center gap-2">
              {#each PRESETS_INTL as preset (preset.id)}
                <button
                  type="button"
                  class="border-border-subtle rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-200
                    {activePresetId === preset.id
                    ? 'bg-accent-primary border-accent-primary text-white'
                    : 'bg-bg-card text-text-secondary'}"
                  aria-pressed={activePresetId === preset.id}
                  use:tapPulse
                  onclick={() => applyPreset(preset)}
                >
                  {preset.label}
                </button>
              {/each}
            </div>
          </div>
        </div>

        <label class="text-text-secondary flex flex-col gap-1.5 text-xs font-semibold">
          Base URL
          <input
            type="url"
            bind:value={settings.baseUrl}
            autocapitalize="off"
            spellcheck="false"
            placeholder="https://api.openai.com/v1"
            class={inputClass}
          />
        </label>

        <label class="text-text-secondary flex flex-col gap-1.5 text-xs font-semibold">
          API-ключ
          <div class="relative">
            <input
              type={showKey ? 'text' : 'password'}
              bind:value={settings.apiKey}
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              placeholder="sk-…"
              class="{inputClass} pr-12"
            />
            <button
              type="button"
              class="text-text-muted absolute inset-y-0 right-0 flex w-12 items-center justify-center"
              aria-label={showKey ? 'Скрыть ключ' : 'Показать ключ'}
              use:tapPulse
              onclick={() => (showKey = !showKey)}
            >
              {#if showKey}<EyeOff size={20} />{:else}<Eye size={20} />{/if}
            </button>
          </div>
        </label>

        <div class="text-text-secondary flex flex-col gap-1.5 text-xs font-semibold">
          Модель
          <input
            type="text"
            bind:value={settings.model}
            list="model-options"
            autocapitalize="off"
            spellcheck="false"
            placeholder="gpt-4o-mini"
            class={inputClass}
          />
          <datalist id="model-options">
            {#each models as name (name)}<option value={name}></option>{/each}
          </datalist>
          <button
            type="button"
            class="text-accent-primary mt-0.5 self-start text-xs font-medium disabled:opacity-50"
            disabled={loadingModels || settings.apiKey.trim() === ''}
            use:tapPulse
            onclick={() => void loadModels()}
          >
            {loadingModels ? 'Загружаю список моделей…' : 'Загрузить список моделей'}
          </button>
          {#if modelsError}
            <p class="text-xs text-red-500">{modelsError}</p>
          {/if}
        </div>

        {#if settings.error}
          <p class="text-sm text-red-500">{settings.error}</p>
        {/if}

        {#if settings.checkMessage}
          <p class="text-sm {settings.checkOk ? 'text-fresh-badge' : 'text-red-500'}">
            {settings.checkMessage}
          </p>
        {/if}

        <Button type="submit" disabled={settings.saving}>
          <Save size={20} />
          {settings.saving ? 'Сохранение…' : 'Сохранить'}
        </Button>

        <div class="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            class="flex-1"
            disabled={settings.checking}
            onclick={() => void settings.check()}
          >
            <Plug size={18} />
            {settings.checking ? 'Проверка…' : 'Проверить'}
          </Button>
          <Button type="button" variant="ghost" class="flex-1" onclick={() => settings.reset()}>
            <RotateCcw size={18} />
            Сбросить
          </Button>
        </div>
      </form>
    {/if}
  </div>

  {#snippet dock()}
    <FloatingDock context="Настройки">
      <Button variant="secondary" class="flex-1" onclick={() => navigation.pop()}>
        <ArrowLeft size={18} />
        Назад
      </Button>
    </FloatingDock>
  {/snippet}
</Screen>

