<div align="center">

# 👨‍🍳 Sous

### Шеф по остаткам / Leftover Chef

**Превращает то, что завалялось в холодильнике, в подробный пошаговый рецепт.**

Offline-first приложение на Tauri v2 + Rust + Svelte 5: ты отмечаешь продукты, а нейросеть придумывает блюдо. История, настройки и API-ключи живут **только на твоём устройстве**.

<br />

[![CI](https://github.com/Fantom1901/Un-chef-intelligent/actions/workflows/ci.yml/badge.svg?style=for-the-badge)](https://github.com/Fantom1901/Un-chef-intelligent/actions/workflows/ci.yml)
[![Tauri](https://img.shields.io/badge/Tauri-v2-FFC131?style=for-the-badge&logo=tauri&logoColor=white)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![Svelte](https://img.shields.io/badge/Svelte-v5-FF3E00?style=for-the-badge&logo=svelte&logoColor=white)](https://svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Android](https://img.shields.io/badge/Android-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://www.android.com/)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-3DA639?style=for-the-badge&logo=gnu&logoColor=white)](./LICENSE)

**Статус:** рабочее приложение, готовое к release-сборке под Android (arm64).

</div>

---

## ✨ Возможности

**Проблема.** Открываешь холодильник — там полтора ингредиента, и непонятно, что из этого приготовить. **Sous** решает это просто: выбираешь, что есть, получаешь рецепт, который максимально использует твои продукты и подсказывает, чего не хватает.

**Приватность — не маркетинг, а архитектура.** Никаких аккаунтов и облака по умолчанию:
- 🗄️ **История рецептов** хранится локально в **SQLite** (`tauri-plugin-sql` + миграции в Rust).
- 🔑 **API-ключи и настройки** лежат на устройстве в `tauri-plugin-store` (`settings.json`) и никогда не логируются.
- 🧠 Запросы к нейросети уходят **напрямую с твоего устройства** — прокси-сервера посередине нет.

### Что умеет приложение

- 🥕 **Управление продуктами** — встроенный каталог с категориями, поиск и фильтры, каскадное появление карточек.
- ➕ **Свои продукты** — добавление с авто-подбором эмодзи и каталогом иконок, удаление через long-press с подтверждением.
- 🤖 **Гибридный режим ИИ (3 варианта):**
  - **Бесплатно из коробки (`free`)** — готовый шлюз, работает без настроек и ключей. С честными лимитами (≈1 запрос / 45 сек).
  - **Свой ключ (`byok`)** — любой OpenAI-совместимый провайдер: OpenAI, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, AITUNNEL, ProxyAPI, RouterAI… с готовыми пресетами (в т.ч. без VPN в РФ).
  - **Cloud Pro (`roadmap`)** — подписка с доступом к продвинутым моделям через прокси автора. *Пока в планах, в коде ещё не реализовано.*
- 📜 **История рецептов** — список из SQLite, поиск, детальный экран, удаление и полная очистка.
- 🍳 **Пошаговая готовка** — полноэкранные слайды со свайпами, интерактивные таймеры (старт/пауза/сброс), звуковой сигнал через Web Audio и вибро-отклик.
- 💡 **Совет шефа** и разметка «что использую / что докупить» в каждом рецепте.
- 🌗 **Тема System / Light / Dark** — плавная смена через View Transitions API, защита от светлой вспышки при старте, уважение `prefers-reduced-motion`.
- 📱 **Нативная адаптация Android** — синхронизация статус-бара и панели навигации с темой через **JNI → `MainActivity.setSystemTheme`**, edge-to-edge и корректный safe-area.
- ✨ **Фирменный UX** — «кастрюля-лоадер», тактильный `tapPulse` на каждом касании, haptics, плавные переходы между экранами.
- 🧪 **Dev Studio** (`Ctrl+Shift+D`) — лаборатория анимаций и просмотрщик экранов; вырезается из прод-бандла.

<!-- TODO: Добавить скриншоты интерфейса (Android / Desktop) -->

---

## 🛠 Технологический стек

**Frontend**
- **Svelte 5** с рунами (`$state`, `$derived`, `$effect`, `$props`) — без Svelte 4-синтаксиса
- **TypeScript** (strict) + **Vite**
- **Tailwind CSS v4** (конфигурация только в `src/app.css` через `@theme`, без `tailwind.config.js`)
- **bits-ui**, **lucide-svelte**

**Rust Core & Tauri**
- **Tauri v2** (`#[tauri::command]`, `#[cfg_attr(mobile, tauri::mobile_entry_point)]`)
- **reqwest** (`json`, `rustls-tls`) для запросов к LLM, `serde`/`serde_json`
- **tauri-plugin-http** — сетевые права для WebView

**Storage (локально на устройстве)**
- **tauri-plugin-sql** + **SQLite** — миграции, таблицы `recipes` и `custom_products`
- **tauri-plugin-store** — API-ключ, Base URL, модель, активный режим (`settings.json`)

**Android Native (JNI)**
- **jni 0.21** — только под `cfg(target_os = "android")`
- JNI-вызов `MainActivity.setSystemTheme(Z)V` для синхронизации системных панелей

### Как это работает

```mermaid
flowchart TD
    UI["🎨 UI · Svelte 5 Runes<br/>(сторы navigation / ingredients / recipe / settings)"]
    API["🌉 api/tauri.ts<br/>invoke(...) — единственная точка вызовов"]
    CMD["🦀 Rust commands<br/>generate_recipe · check_connection · list_models"]
    MODE{"Выбор провайдера ИИ<br/>AppSettings.ai_mode"}

    FREE["☁️ Free-режим<br/>шлюз Pollinations<br/>(без ключа, лимиты)"]
    BYOK["🔑 BYOK-режим<br/>твой ключ · base_url · model"]

    STORE[("🔐 tauri-plugin-store<br/>settings.json")]
    DB[("🗄️ SQLite · leftover_chef.db<br/>recipes · custom_products")]
    JNI["📱 Android JNI<br/>MainActivity.setSystemTheme"]

    UI --> API --> CMD
    CMD --> MODE
    MODE --> FREE
    MODE --> BYOK
    CMD --> STORE
    UI -.->|"@tauri-apps/plugin-sql"| DB
    UI -.->|"set_system_theme"| JNI
```

> Сетевые запросы к нейросети идут **только из Rust** (`commands/ai.rs`) — никакого CORS из WebView и строгая валидация JSON-ответа на бэкенде.

---

## 📂 Структура проекта

```text
sous/
├── index.html                 # каркас + инлайновый скрипт темы (защита от светлой вспышки)
├── package.json               # скрипты dev / build / android:*
├── vite.config.ts             # алиас $lib, dev-сервер :1420
├── src/                       # 🎨 FRONTEND (Svelte 5 + TS)
│   ├── main.ts                # точка входа (mount)
│   ├── App.svelte             # каркас, стек вьюх, монтирование Dev Studio
│   ├── app.css                # дизайн-система Tailwind v4 (@theme, токены, анимации)
│   └── lib/
│       ├── api/
│       │   ├── tauri.ts       # единственное место invoke(...) к Rust-командам
│       │   └── db.ts          # единственное место работы с SQLite
│       ├── state/             # глобальное состояние на рунах (.svelte.ts)
│       │   ├── navigation.svelte.ts   # стек полноэкранных вьюх + back + клавиатура
│       │   ├── ingredients.svelte.ts  # каталог + свои продукты
│       │   ├── settings.svelte.ts     # режим ИИ: free / byok
│       │   ├── recipe.svelte.ts       # оркестрация потока генерации
│       │   ├── history.svelte.ts      # история рецептов
│       │   ├── theme.svelte.ts        # System / Light / Dark + View Transitions
│       │   └── confirm.svelte.ts      # полноэкранные подтверждения
│       ├── components/        # layout · products · recipe · history · settings · ui
│       ├── utils/             # system-ui (Android JNI) · haptics · recipe-steps · emojis
│       ├── actions/tapPulse.ts        # тактильный импульс нажатия
│       └── dev-studio/        # Dev Studio (только dev, вырезается из прод-бандла)
└── src-tauri/                 # 🦀 BACKEND (Rust + Tauri v2)
    ├── Cargo.toml             # зависимости + оптимизированный release-профиль
    ├── tauri.conf.json        # окно, иконки, preload SQLite, minSdk 24
    ├── capabilities/default.json  # права: core / sql / store / http
    └── src/
        ├── main.rs            # тонкая точка входа → lib.rs
        ├── lib.rs             # регистрация плагинов и команд
        ├── models.rs          # зеркало TS-типов (serde, camelCase)
        └── commands/
            ├── ai.rs          # запрос к LLM, retry, строгий парсинг, лимиты
            ├── db.rs          # SQLite-схема и миграции
            ├── settings.rs    # хранение настроек + миграция старых конфигов
            └── system_ui.rs   # JNI → MainActivity.setSystemTheme (Android)
```

---

## 🚀 Установка и запуск

### Предварительные требования
- **Node.js** (LTS) и **npm**
- **Rust** и `cargo` (стабильный тулчейн)
- Системные зависимости **[Tauri v2](https://tauri.app/start/prerequisites/)** для твоей ОС
- Для Android: **Android SDK** + **NDK**, **JDK 17+**, переменные `ANDROID_HOME` / `NDK_HOME`, rust-таргеты

### Запуск на десктопе

```bash
npm install
npm run tauri dev
```

### Сборка под Android

```bash
# Rust-таргеты для Android
rustup target add aarch64-linux-android

npm run android:init    # один раз: генерирует src-tauri/gen/android
npm run android:dev     # запуск на устройстве/эмуляторе
npm run android:build   # release-сборка

# Release APK под arm64 (подпись через keystore):
npx tauri android build --apk --target aarch64
```

> [!TIP]
> Для Android убедись, что заданы `ANDROID_HOME` (путь к Android SDK) и `NDK_HOME` (путь к NDK),
> а также установлен JDK 17+. Без этого сборка под Android не стартует.

> [!IMPORTANT]
> При первом запуске приложение **уже готово к работе**: активен бесплатный режим (`free`) — ключ не нужен, но действуют лимиты шлюза.
> Чтобы снять лимиты, открой **Настройки → «Свой API-ключ»** и укажи ключ любого OpenAI-совместимого провайдера (есть готовые пресеты), затем нажми «Проверить» и «Сохранить». Ключ хранится только на устройстве.

---

## 📄 Лицензия

Клиентская часть **Sous** распространяется под лицензией **[GNU AGPL-3.0](./LICENSE)**.

Это гарантирует прозрачность кода и, что особенно важно для приложения, работающего с твоими **API-ключами**, — полную проверяемость и безопасность хранения секретов на устройстве. Любые модификации, распространяемые как сервис, обязаны оставаться открытыми.

<div align="center"><sub>Сделано с ❤️ на Rust, Tauri v2 и Svelte 5.</sub></div>

