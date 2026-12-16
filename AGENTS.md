# AGENTS.md — Sous

Offline-first Android-приложение: пользователь выбирает продукты, Rust-бэкенд запрашивает у LLM
(OpenAI-compatible API) рецепт в строгом JSON. История и настройки хранятся только на устройстве.

Этот файл — рабочая инструкция для AI-агентов и разработчиков по **текущей** архитектуре.
Держите его синхронным с кодом: при изменении конвенций/структуры правьте и здесь.

## Брендинг и идентификаторы
- **Название продукта — `Sous`** (`productName` в `src-tauri/tauri.conf.json`, заголовок окна,
  `app_name`/`main_activity_title` в `strings.xml`).
- **`identifier` / `applicationId` / Kotlin-пакет оставлены `com.leftoverchef.app`** намеренно —
  для обратной совместимости с уже установленными сборками и локальной БД (`leftover_chef.db`).
  Пакет — не «бренд», а технический ключ; не переименовывать без миграции данных.
- Каталоги/крейты сохранили исторические имена (`leftover-chef`, `leftover_chef_lib`) — это ок.

## Стек (версии не понижать)
- Tauri **v2** (таргет Android) · Rust, `src-tauri/`
- Svelte **5** (TypeScript, Runes) + Vite, чистый SPA (без SvelteKit)
- TailwindCSS **v4** через `@tailwindcss/vite`; конфигурация только в `src/app.css`
  (`@import "tailwindcss"`, `@theme`, `@utility`). Нет `tailwind.config.js`.
- `bits-ui`, `lucide-svelte` (импорт по иконке: `lucide-svelte/icons/<name>`)
- Rust: `reqwest 0.12` (`json`, `rustls-tls`), `serde`, `tauri-plugin-sql` (sqlite),
  `tauri-plugin-store`, `tauri-plugin-http`, `jni 0.21` (**только** под `cfg(target_os = "android")`)

## Жёсткие запреты
- **Svelte 4 запрещён:** никаких `export let`, `$:`, `writable/readable` stores, `on:click`
  (используй `onclick`), `<slot>` (используй `{#snippet}` / `{@render}`). Только руны:
  `$state`, `$derived`, `$effect`, `$props`, `$bindable`. См. `svelte.config.js` (runes принудительно
  для своего кода, `node_modules` — legacy).
- **Tailwind v3 запрещён:** без `tailwind.config.js`, `postcss.config.js`, без
  `@tailwind base/components/utilities`.
- **Сетевые запросы к LLM — только из Rust** (`commands/ai.rs`), не из WebView (CORS, валидация).
- **Запрет на прерываемые `active:scale-*`** для кнопок/карточек (см. «Анимации» ниже).

## Структура
- `src/App.svelte` — каркас: `SafeAreaContainer`, стек вьюх через `{#key navigation.current}`
  с `viewIn`/`viewOut`, монтирование `DevStudioShell` только в dev.
- `src/lib/state/*.svelte.ts` — глобальное состояние на классах с рунами:
  `navigation`, `ingredients`, `settings`, `recipe`, `history`, `theme`, `confirm`.
- `src/lib/api/tauri.ts` — единственное место с `invoke(...)` для команд.
- `src/lib/api/db.ts` — единственное место работы с SQLite (`@tauri-apps/plugin-sql`).
- `src/lib/actions/tapPulse.ts` — Svelte Action тактильного импульса (см. ниже).
- `src/lib/utils/`: `system-ui.ts` (Android System UI Sync), `haptics.ts` (вибро),
  `recipe-steps.ts` (нормализация шагов/таймеров), `product-emojis.ts`, `transitions.ts`.
- `src/lib/components/{layout,products,recipe,history,settings,ui}/` — UI.
- `src/lib/dev-studio/` — Dev Studio (только dev; вырезается из прод-бандла).
- `src/lib/types/recipe.ts` ⇄ `src-tauri/src/models.rs` — **зеркальные** типы (camelCase в JSON,
  enum — lowercase); менять только парой.
- `src-tauri/src/lib.rs` — регистрация плагинов и команд.
- `src-tauri/src/commands/{ai,db,settings,system_ui}.rs`.
- `src-tauri/capabilities/default.json` — права Tauri v2 (sql, store, http).

## Ключевые архитектурные решения и соглашения

### 1. Android System UI Sync (статус-бар + навигация)
Цвет иконок системных панелей синхронизируется с темой приложения:
- Фронтенд: `src/lib/utils/system-ui.ts` → `applySystemTheme(light)` вызывает
  `invoke('set_system_theme', { light })` (только если `isTauri()`).
- Rust: `commands/system_ui.rs` → команда `set_system_theme(light)`; на Android через
  `window.with_webview(|w| w.jni_handle().exec(...))` вызывает
  **`MainActivity.setSystemTheme(Z)V`** (JNI, `call_static_method_unchecked`).
- Kotlin: `gen/android/.../MainActivity.kt` — `@JvmStatic fun setSystemTheme(light: Boolean)`,
  кэш `pendingLightTheme` для вызовов до создания активити, `runOnUiThread` + `WindowCompat`,
  legacy-флаги для API < 30.
- Тема дёргается из `state/theme.svelte.ts` (при `init()` и в `#applyResolved`).
- На не-Android платформах команда — no-op (единый фронтенд-код везде).
- **Обязательно:** метод защищён от R8/ProGuard в
  `gen/android/app/proguard-rules.pro`:
  ```
  -keep class com.leftoverchef.app.MainActivity {
      public static void setSystemTheme(boolean);
      *;
  }
  ```
  Без этого правила release-сборка обфусцирует/удалит метод → JNI-вызов падает.

### 2. Гибридный режим ИИ: «Бесплатно» (`free`) + «Свой API-ключ» (`byok`)
Приложение работает сразу после установки без регистрации/VPN/ключей, но сохраняет гибкость
для продвинутых пользователей. Режим — поле `aiMode: "free" | "byok"` в `AppSettings`
(`src-tauri/src/models.rs` ⇄ `src/lib/types/recipe.ts`).
- **Дефолт и миграция:** `AppSettings::default()` → `ai_mode = "free"`. Мягкая миграция в
  `commands/settings.rs::load` — если в сторе уже был непустой `apiKey`, а поля `aiMode` не
  было, включаем `byok` (обратная совместимость). Пустой стор (первый запуск) остаётся `free`.
- **Константы free** (`models.rs`): `base_url = https://text.pollinations.ai/openai/v1`,
  `model = openai`, `api_key = free-pollinations` (заглушка, валидный ключ не нужен).
- **BYOK-поля не затираются:** `base_url`/`api_key`/`model` всегда хранятся в сторе независимо
  от `aiMode`; `AppSettings::active()` возвращает активную тройку по режиму.
- **Маршрутизация** (`commands/ai.rs`): в free используется тройка-константа, в byok —
  пользовательская. `list_models` в free отдаёт `["openai"]` без сети. `check_connection` в
  free **не** дёргает `/models` (legacy-шлюз возвращает на него plain-text со статусом 200 —
  раньше это давало `error decoding response body`), а делает лёгкий `POST /chat/completions`
  (`ping`, `max_tokens: 5`); лимиты (`402/413/422/429/502..=504`) → понятное сообщение.
- **Anthropic-совместимость:** при `base_url.contains("anthropic.com")` в тело запроса
  **не добавляется** `response_format: {"type":"json_object"}` (иначе `HTTP 400`). URL
  склеивается через `base_url.trim_end_matches('/') + "/chat/completions"`.
- **Устойчивый парсинг:** тело ответа **всегда** читается через `resp.text()` → затем
  `serde_json::Value` (никакого прямого `resp.json()`, который на текстовой заглушке даёт
  `error decoding response body`). `extract_json()` снимает ```json-обёртки и вырезает подстроку
  от первой `{` до последней `}`; `snippet()` показывает первые ~120 символов сырого ответа в
  сообщении об ошибке. Реальный ответ `text.pollinations.ai`: `content` — строка с JSON-рецептом,
  `steps` могут приходить массивом строк (обрабатывается `RecipeStepRaw`).
- **Лимиты free:** Classic API `text.pollinations.ai` ограничен 1 запросом в 45 сек и ~1500
  токенами. Статусы `402/413/422/429/502..=504` и таймаут в free отдаются с префиксом
  **`FREE_LIMIT:`** — фронт по нему показывает понятное сообщение и кнопку «Подключить свой
  ключ» (`CookingLoaderView`), сразу открывающую `SettingsView` на вкладке `byok` (`push`).
- **Готовность на главном:** `settings.isConfigured` в free всегда `true` — кнопка генерации
  активна без редиректа в настройки.

### 3. Единая система анимаций и UI
- **Тактильный отклик всех кнопок и карточек — только через Svelte Action `use:tapPulse`**
  (`src/lib/actions/tapPulse.ts`) + глобальные `@keyframes tap-pulse-a/b` в `src/app.css`.
  Импульс — завершённая CSS-анимация (классы чередуются, снимаются по `animationend`).
- **`active:scale-*` / `:active`-масштаб запрещены** — на быстром тапе в Android WebView
  анимация не успевает доиграть и даёт «рывок». Используйте `use:tapPulse`.
- Фирменный брендинг: **иконка/лоадер кастрюли** (`SimmeringPotLoader.svelte`) на терракотовом
  фоне **`#E05A3A`** (`--color-accent-primary`, `--color-loader-bg`, `ic_launcher_background`).
  Есть также альтернативный `PizzaGiftLoader.svelte` (TGS-эстетика, SVG-only, GPU-свойства).
- Все анимации — только GPU-свойства (`transform`/`opacity`/`clip-path`); уважаем
  `prefers-reduced-motion`.
- Смена темы: View Transitions API с кросс-фейдом, fallback — класс `theme-switching`.

### 4. Dev Studio / Animation Lab
- `src/lib/dev-studio/` — модульная лаборатория (Ctrl+Shift+D): `AnimationLab` (живой тюнинг
  параметров лоадеров + экспорт JSON) и `ScreenPreviewer` (изолированные экраны, вьюпорты,
  сценарии, симуляция safe-area). Включается только при `import.meta.env.DEV`; в проде
  вся ветка — мёртвый код и вырезается из бандла.

### 5. Сборка и подпись Android
- Целевая архитектура — **`aarch64`** (arm64). Release-профиль Cargo оптимизирован:
  `opt-level = "s"`, `lto = "thin"`, `codegen-units = 8`, `panic = "abort"`, `strip = true`.
- Автоматическое имя выходного APK: **`Sous-v<version>-arm64.apk`** (и `-debug` для debug),
  реализовано в `gen/android/app/build.gradle.kts` (использует `-ParchList` от Tauri).
- Подпись — `sous-release.keystore` (signingConfig `release` в `build.gradle.kts`).
- **`.keystore` / `.jks` НЕ коммитить в Git** (уже в `.gitignore`); пароли — не в репозиторий.

## Команды
```bash
npm install
npm run dev              # только фронтенд (Vite, :1420)
npm run check            # svelte-check (TS + Svelte) — обязательная проверка
npm run build            # сборка фронтенда в dist/
cargo check --manifest-path src-tauri/Cargo.toml
npm run tauri dev        # десктопное окно для разработки

# Android (нужны Android SDK/NDK, JDK 17+, ANDROID_HOME, NDK_HOME, rust-таргеты)
rustup target add aarch64-linux-android
npm run android:init     # один раз: генерирует src-tauri/gen/android
npm run android:dev
# Release APK под arm64 (подпись через sous-release.keystore):
npx tauri android build --apk --target aarch64
```

## Соглашения
- Safe area: утилиты `pt-safe`, `pb-safe`, `px-safe`, `px-gutter`, `h-app`, `min-h-app`
  (см. `app.css`); `viewport-fit=cover` в `index.html`. Отступы применяются точечно внутри вьюх.
- `Screen.svelte` — общий каркас экрана (App Bar expanded/collapsed по Samsung One UI, hero-зона,
  `dock` снизу). Вложенные экраны — `headerMode="collapsed"`.
- Навигация — стек полноэкранных вьюх (`navigation.push/replace/pop/reset`) + системная кнопка
  «назад» через `history.pushState`/`popstate`; клавиатура скрывает `FloatingDock`.
- Подтверждения — полноэкранный `ConfirmView` через `confirm.ask({...})`, не модалки.
- Текст по умолчанию не выделяется; для контента рецепта — `select-allow`.
- Настройки — только `tauri-plugin-store` (`settings.json`), в логи не выводить. Хранятся оба
  режима ИИ: `aiMode`, а также BYOK-поля (`apiKey`/`baseUrl`/`model`) — они не затираются при
  переключении в `free`.
- Схема SQLite — только через миграции в `commands/db.rs` (новая версия = новый `Migration`,
  старые не править). `DB_URL` совпадает с `plugins.sql.preload` в `tauri.conf.json`.
- Android edge-to-edge: `MainActivity` (флаг `uiMode` в `configChanges`, `adjustResize`),
  согласовано с `interactive-widget=resizes-content` в `index.html`.
