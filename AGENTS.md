# AGENTS.md — Sous

Offline-first приложение (**Android + десктоп**): пользователь выбирает продукты, Rust-бэкенд
запрашивает у LLM (OpenAI-compatible API) рецепт в строгом JSON. История и настройки хранятся
только на устройстве.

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
- Tauri **v2** — таргеты **Android + десктоп** (Linux, Windows, macOS), Rust, `src-tauri/`.
- Svelte **5** (TypeScript, Runes) + **Vite 8**, чистый SPA (без SvelteKit).
- TailwindCSS **v4** через `@tailwindcss/vite`; конфигурация только в `src/app.css`
  (`@import "tailwindcss"`, `@theme`, `@utility`). Нет `tailwind.config.js`.
- `bits-ui ^2.20`, `lucide-svelte ^1.0` (импорт по иконке: `lucide-svelte/icons/<name>`).
- Tauri JS-плагины: `@tauri-apps/api ^2.13`, `plugin-http ^2.10`, `plugin-sql ^2.7`,
  `plugin-store ^2.5`, `@tauri-apps/cli ^2.13`.
- Toolchain фронтенда: `svelte ^5.57`, `svelte-check ^4.7`, `typescript ^5.9`,
  `@sveltejs/vite-plugin-svelte ^7.3`, `@types/node ^26.6`.
- Rust (`edition = "2021"`, `rust-version = "1.77"`): `tauri 2`, `tauri-plugin-sql 2` (sqlite),
  `tauri-plugin-store 2`, `tauri-plugin-http 2`, `serde 1`, `serde_json 1`,
  `reqwest 0.12` (`json`, `rustls-tls`), `jni 0.21` (**только** под `cfg(target_os = "android")`).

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
- `src/main.ts` — точка входа (`mount(App)`), импорт `app.css`.
- `src/App.svelte` — каркас: `SafeAreaContainer`, стек вьюх через `{#key navigation.current}`
  с `viewIn`/`viewOut`, монтирование `DevStudioShell` только в dev.
- `src/app.css` — вся дизайн-система Tailwind v4: `@theme`-токены (светлая/тёмная тема),
  `@utility` (safe-area, `h-app`, `select-allow`, `no-scrollbar`), `@keyframes` (в т.ч. `tap-pulse-a/b`).
- `src/lib/state/*.svelte.ts` — глобальное состояние на классах с рунами:
  `navigation`, `ingredients`, `settings`, `recipe`, `history`, `theme`, `confirm`.
- `src/lib/api/tauri.ts` — единственное место с `invoke(...)` для команд.
- `src/lib/api/db.ts` — единственное место работы с SQLite (`@tauri-apps/plugin-sql`).
- `src/lib/actions/tapPulse.ts` — Svelte Action тактильного импульса (см. ниже).
- `src/lib/utils/`: `system-ui.ts` (Android System UI Sync), `haptics.ts` (вибро),
  `recipe-steps.ts` (нормализация шагов/таймеров), `product-emojis.ts` (каталог эмодзи + `guessEmoji`),
  `transitions.ts` (`viewIn`/`viewOut`, `springEase`).
- `src/lib/components/`:
  - `layout/` — `SafeAreaContainer`, `Screen` (App Bar expanded/collapsed), `FloatingDock`;
  - `products/` — `HomeView`, `AddProductView`, `ProductGrid`, `ProductCard`, `CategoryChips`;
  - `recipe/` — `RecipeView`, `RecipeCard`, `CookingStepsView`, `CookingLoaderView`,
    `SimmeringPotLoader`, `PizzaGiftLoader`;
  - `history/` — `HistoryView`; `settings/` — `SettingsView`;
  - `ui/` — `Button`, `ConfirmView`, `EmptyState`.
- `src/lib/dev-studio/` — Dev Studio (только dev; вырезается из прод-бандла):
  `DevStudioShell.svelte`, `studio.svelte.ts`, `panels/{AnimationLab,ScreenPreviewer}.svelte`,
  `mocks/{ingredients,recipes}.ts`, `wrappers/ViewportFrame.svelte`.
- `src/lib/types/recipe.ts` ⇄ `src-tauri/src/models.rs` — **зеркальные** доменные типы
  (camelCase в JSON, enum — lowercase); менять только парой. В TS дополнительно живут
  фронтенд-only сущности: `AiMode`, `DEFAULT_SETTINGS`, `FREE_*`-константы, `ProviderPreset`
  и пресеты `PRESETS_RU`/`PRESETS_INTL` (без Rust-зеркала).
- `src-tauri/src/main.rs` — тонкая точка входа → `leftover_chef_lib::run()`.
- `src-tauri/src/lib.rs` — регистрация плагинов и команд.
- `src-tauri/src/models.rs` — Rust-зеркало TS-типов + константы режимов/шлюза.
- `src-tauri/src/commands/{mod,ai,db,settings,system_ui}.rs`.
- `src-tauri/tests/roundtrip.rs` — интеграционные тесты JSON-контракта и гибридного режима.
- `src-tauri/capabilities/default.json` — права Tauri v2 (core, sql, store, http).
- `src-tauri/gen/android/` — сгенерированный `npm run android:init` Android-проект; кастомные
  файлы (`MainActivity.kt`, `proguard-rules.pro`, `build.gradle.kts`) **коммитятся**.
- `.github/workflows/` — CI и релиз (см. «Сборка, подпись и CI/CD»), `.github/scripts/set-version.sh`,
  `.github/dependabot.yml`.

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
  legacy-флаги для API < 30. Там же edge-to-edge (`setDecorFitsSystemWindows(false)` +
  `enableEdgeToEdge()`).
- Тема дёргается из `state/theme.svelte.ts`: при `init()` и в `#applyResolved()` (через `apply()`,
  который вызывается из `$effect` в `App.svelte`).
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
  токенами (таймаут запроса в free — `FREE_REQUEST_TIMEOUT_SECS = 60`). Статусы
  `402/413/422/429/502..=504` и таймаут в free отдаются с префиксом **`FREE_LIMIT:`** — фронт
  по нему (`CookingLoaderView`) показывает понятное сообщение и кнопку «Подключить свой
  ключ», сразу открывающую `SettingsView` на вкладке `byok` (`push`).
- **Готовность на главном:** `settings.isConfigured` в free всегда `true` — кнопка генерации
  активна без редиректа в настройки.
- **Пресеты BYOK:** `SettingsView` предлагает готовые провайдеры из `PRESETS_RU` (без VPN в РФ:
  Pollinations/API Key, AITUNNEL, ProxyAPI, RouterAI, DeepSeek) и `PRESETS_INTL` (OpenAI, Gemini,
  OpenRouter, Groq, Anthropic) — чипы на `use:tapPulse`, заполняют `baseUrl`/`model`.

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
- Смена темы: View Transitions API с кросс-фейдом, fallback — класс `theme-switching`
  (см. `state/theme.svelte.ts`).

### 4. Dev Studio / Animation Lab
- `src/lib/dev-studio/` — модульная лаборатория (Ctrl+Shift+D): `AnimationLab` (живой тюнинг
  параметров лоадеров + экспорт JSON) и `ScreenPreviewer` (изолированные экраны, вьюпорты,
  сценарии, симуляция safe-area; моки в `mocks/`, обёртка `wrappers/ViewportFrame.svelte`).
  Включается только при `import.meta.env.DEV`; в проде вся ветка — мёртвый код и вырезается
  из бандла.

### 5. Сборка, подпись и CI/CD
**Android**
- `compileSdk`/`targetSdk = 37`, `minSdk = 24` (`tauri.conf.json` → `bundle.android.minSdkVersion`).
- Подпись release: `keystore.properties` (локально, в `.gitignore`) → иначе переменные окружения
  `storeFile`/`storePassword`/`keyAlias`/`keyPassword` (CI). Дефолт — `../sous-release.keystore`,
  alias `sous` (см. `gen/android/app/build.gradle.kts`).
- Автоматическое имя выходного APK: **`Sous-v<version>-<abi>.apk`** (`-debug` для debug),
  реализовано в `gen/android/app/build.gradle.kts` (использует `-ParchList` от Tauri).
- Release-профиль Cargo оптимизирован: `opt-level = "s"`, `lto = "thin"`, `codegen-units = 8`,
  `panic = "abort"`, `strip = true`.
- **`.keystore` / `.jks` / `keystore.properties` НЕ коммитить в Git** (уже в `.gitignore`);
  пароли — не в репозиторий.

**Десктоп**
- Кросс-платформенная сборка через `tauri-action`: Linux `x86_64`/`aarch64`, Windows
  `x86_64`/`aarch64`, macOS `universal-apple-darwin`.
- Артефакты: `.deb`, `.rpm`, `.AppImage`, `.msi`, `.exe`, `.dmg`, `.app.tar.gz`.

**GitHub Actions**
- `.github/workflows/ci.yml` (push/PR в `main`): job `frontend` — `npm ci` → `npm run check`
  → `npm run build`; job `rust` — `cargo check` → `cargo clippy --all-targets` →
  `cargo test --no-fail-fast` с Markdown-отчётом (список тестов + `passed/failed`) в
  `$GITHUB_STEP_SUMMARY`.
- `.github/workflows/release.yml` (тег `v*` или ручной запуск): резолвит версию, вызывает
  `release-android.yml` и `release-desktop.yml`, публикует GitHub Release со всеми артефактами.
- `.github/workflows/release-android.yml`: матрица split-APK `arm64`/`armv7`/`x86`/`x64`
  (`aarch64`/`armv7`/`i686`/`x86_64`-linux-android) + job universal APK и AAB (Google Play).
  NDK `27.0.12077973`, JDK 17; keystore и пароли — из secrets (`ANDROID_KEYSTORE_BASE64` и др.).
- `.github/workflows/release-desktop.yml`: матрица десктоп-таргетов (см. выше).
- `.github/scripts/set-version.sh` — прописывает `$VERSION` в `package.json`,
  `src-tauri/tauri.conf.json` и `src-tauri/Cargo.toml`.
- `.github/dependabot.yml` — еженедельные обновления `github-actions`/`npm`/`cargo`; игнорирует
  `jni` (0.22 меняет JNI-API) и `typescript 7.0.x` (несовместим с `svelte-check`).

## Команды
```bash
npm install
npm run dev              # только фронтенд (Vite, :1420)
npm run preview          # предпросмотр собранного фронтенда
npm run check            # svelte-check (TS + Svelte) — обязательная проверка
npm run build            # сборка фронтенда в dist/
cargo check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri dev        # десктопное окно для разработки

# Android (нужны Android SDK/NDK, JDK 17+, ANDROID_HOME, NDK_HOME, rust-таргеты)
rustup target add aarch64-linux-android
npm run android:init     # один раз: генерирует src-tauri/gen/android
npm run android:dev
npm run android:build    # tauri android build
# Release APK под arm64 (подпись через sous-release.keystore):
npx tauri android build --apk --target aarch64
# Universal APK (все ABI) и AAB для Google Play:
npx tauri android build --apk
npx tauri android build --aab
```

## Соглашения
- Safe area: утилиты `pt-safe`, `pb-safe`, `px-safe`, `pl-safe`, `pr-safe`, `px-gutter`,
  `px-gutter-sm`, `h-app`, `min-h-app` (см. `app.css`); `viewport-fit=cover` в `index.html`.
  Отступы применяются точечно внутри вьюх.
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
  старые не править). `DB_URL` совпадает с `plugins.sql.preload` в `tauri.conf.json`
  (`sqlite:leftover_chef.db`).
- Android edge-to-edge: `MainActivity` (флаг `uiMode` в `configChanges`, `adjustResize`),
  согласовано с `interactive-widget=resizes-content` в `index.html`.
- Тесты: юнит-тесты парсинга в `commands/ai.rs` и интеграционные в `src-tauri/tests/roundtrip.rs`;
  прогонять `cargo test` (и `cargo clippy --all-targets`) перед коммитом.
