# TASKS.md — дорожная карта Sous

Статус: **рабочее приложение**, готовое к release-сборке под Android (arm64).
Исторический план по «фазам» устарел — ниже фактическое состояние кода и актуальный backlog.

## Выполнено (Done)

### Брендинг и ассеты
- [x] **Ребрендинг в `Sous`**: `productName`, заголовок окна, `app_name`/`main_activity_title`,
      `<title>`, `theme-color`; `applicationId`/пакет сохранены `com.leftoverchef.app` (совместимость БД)
- [x] **Кастомная иконка + adaptive icon**: перегенерированы все размеры (`icons/*`),
      `mipmap-*/ic_launcher*`, `ic_launcher_background = #E05A3A` (терракотовый)
- [x] Защита от светлой вспышки при старте: инлайновый скрипт темы в `index.html`

### Архитектура и стек
- [x] Tauri v2 + Svelte 5 (Runes) + TypeScript + Vite, Tailwind v4 (`@tailwindcss/vite`)
- [x] Rust-бэкенд: `lib.rs` с `#[cfg_attr(mobile, tauri::mobile_entry_point)]`, плагины sql/store/http
- [x] Модели Rust ⇄ TS-типы (зеркальные, camelCase), `RecipeStep` с таймерами + обратная совместимость
- [x] SQLite-схема и миграции (`recipes`, `custom_products`) через `tauri-plugin-sql`
- [x] Права Tauri v2 (`capabilities/default.json`): core/sql/store/http

### Навигация и UI-каркас
- [x] Переход от BottomNav-вкладок к **стеку полноэкранных вьюх** (`navigation.svelte.ts`),
      системная кнопка «назад» (`history.pushState`/`popstate`), скрытие дока при клавиатуре
- [x] `Screen.svelte`: App Bar expanded/collapsed (Samsung One UI), hero-зона, `FloatingDock`
- [x] `SafeAreaContainer` + safe-area утилиты (`pt-safe`/`pb-safe`/`px-gutter`/`h-app`)
- [x] Полноэкранные подтверждения (`ConfirmView` + `confirm.svelte.ts`) вместо модалок

### Анимации и UX
- [x] **Unified `tapPulse` UX**: Svelte Action `use:tapPulse` + глобальные `@keyframes tap-pulse-a/b`
      (отказ от прерываемых `active:scale-*`), применён на кнопках/карточках/чипах
- [x] Фирменный **лоадер кастрюли** (`SimmeringPotLoader.svelte`) и альтернативный
      `PizzaGiftLoader.svelte` (SVG-only, GPU-свойства)
- [x] Haptics (`navigator.vibrate`) на тап/long-press/удаление; long-press удаления своих продуктов
- [x] Тёмная тема System/Light/Dark с View Transitions API + CSS-fallback; `prefers-reduced-motion`

### Android System UI Sync
- [x] Нативная синхронизация статус-бара и навигации: `set_system_theme` → JNI →
      `MainActivity.setSystemTheme(Z)V`; edge-to-edge, кэш `pendingLightTheme`
- [x] Правило защиты JNI-метода от R8/ProGuard (`proguard-rules.pro`)
- [x] `uiMode` в `configChanges`, `adjustResize` + `interactive-widget=resizes-content`

### Продукты и локальные данные
- [x] Обёртка над `@tauri-apps/plugin-sql` (`src/lib/api/db.ts`), загрузка своих продуктов при старте
- [x] Категории/фильтры/поиск в сетке продуктов; каскадное появление карточек
- [x] Добавление своих продуктов: авто-подбор эмодзи, каталог иконок (`product-emojis.ts`)
- [x] Удаление своих продуктов (long-press → подтверждение)

### Генерация рецептов (LLM)
- [x] Развёрнутый системный промпт шефа; поля `servings`/`notes` в UI
- [x] Строгая валидация ответа (`deny_unknown_fields`), один повтор при невалидном JSON
- [x] Состояния загрузки/ошибок/отмены, понятные сообщения (401/403/404/429/таймаут)
- [x] Сохранение рецепта в историю после генерации
- [x] **Гибридный AI-режим** `free` (Pollinations, из коробки) + `byok` (свой ключ):
      `aiMode` в `AppSettings`, миграция старых конфигураций, `AppSettings::active()`
- [x] Устойчивый парсинг ответа (снятие ```json-обёрток, вырезание `{…}`) — совместимость
      с бесплатными шлюзами и Anthropic (без `response_format`)
- [x] Чтение тела ответа через `resp.text()` → `serde_json::Value` (никакого прямого `resp.json()`);
      `check_connection` в free — лёгкий `POST /chat/completions` вместо `/models` (legacy-шлюз
      отдаёт на `/models` plain-text → `error decoding response body`), `snippet()` с фрагментом ответа
- [x] Юнит-тесты парсинга в `commands/ai.rs` (`extract_json`, `snippet`, URL, `response_format`)
- [x] Обработка лимитов free (`402/413/422/429/502..=504`, таймаут) с префиксом `FREE_LIMIT:`
      и кнопкой «Подключить свой ключ» на экране ошибки
- [x] `SettingsView`: сегментированный переключатель режима, карточка free, пресеты провайдеров
      (без VPN в РФ / зарубежные через VPN) на чипах `use:tapPulse`

### История
- [x] Список рецептов из SQLite, детальный экран (`RecipeCard`), мета-строка сложности
- [x] Поиск по истории, удаление записей, полная очистка
- [x] Нормализация старых записей (`steps: string[]` → `RecipeStep[]`) и парсинг таймеров из текста

### Настройки
- [x] API-ключ / Base URL / модель в `tauri-plugin-store` (`settings.json`), показ/скрытие ключа
- [x] «Проверить соединение» и выбор модели из `/models`
- [x] Выбор темы (System/Light/Dark), сброс к значениям по умолчанию

### Пошаговая готовка
- [x] `CookingStepsView`: полноэкранные слайды с таймерами (пауза/сброс), свайпы, прогресс
- [x] Быстрый выход из потока готовки (`navigation.reset`)

### Dev-инструменты
- [x] **Dev Studio / Animation Lab** (`src/lib/dev-studio/`): живой тюнинг лоадеров + экспорт JSON,
      ScreenPreviewer (вьюпорты, сценарии, симуляция safe-area), только в dev-сборке

### Release-пайплайн и подпись
- [x] Оптимизированный release-профиль Cargo (`opt-level="s"`, `lto="thin"`, `codegen-units=8`,
      `panic="abort"`, `strip=true`)
- [x] Авто-именование APK: `Sous-v<version>-arm64.apk` (`build.gradle.kts` через `-ParchList`)
- [x] Подпись release через `sous-release.keystore`; `.keystore`/`.jks` в `.gitignore`
- [x] Целевая сборка `aarch64`: `npx tauri android build --apk --target aarch64`

## Backlog / Следующие шаги

### Функционал рецептов
- [ ] Экспорт/шеринг рецепта (текст/изображение)
- [ ] Избранное и теги для рецептов в истории
- [ ] Продолжение генерации/вариации на основе сохранённого рецепта
- [ ] Настройка «исключить продукты» (аллергии/диеты) в запросе к LLM

### Тестирование
- [ ] Проверка на разных версиях Android (API 24, 30–34, 35+) и разрешениях экрана
- [ ] Тест edge-to-edge и safe-area на устройствах с вырезом/жестами
- [ ] Тест смены темы (в т.ч. системной) без пересоздания активити
- [x] Юнит-тесты Rust (`src-tauri/tests/roundtrip.rs`): JSON-контракт рецепта + логика
      гибридного режима (`AppSettings::default`/`active`, обратная совместимость без `aiMode`)
- [ ] Прогон `npm run check` и `cargo check` в CI

### Полировка UX
- [ ] Нативный сплэш-скрин для Android
- [ ] Ревью доступности (размеры тач-таргетов, контраст, скринридер)
- [ ] Микро-полировка анимаций лоадеров и переходов

### Подготовка к релизу
- [ ] Версионирование (`version` в `tauri.conf.json`/`Cargo.toml`/`tauri.properties`) и changelog
- [ ] Вынос паролей keystore из `build.gradle.kts` в `keystore.properties`/env
- [ ] Финальная release-сборка APK/AAB и публикация

