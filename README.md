<div align="center">

# 👨‍🍳 Sous

**Offline-first генератор пошаговых рецептов из продуктов, которые есть в холодильнике.**

Ты отмечаешь продукты, а нейросеть придумывает блюдо. История, настройки и API-ключи живут **только на твоём устройстве**.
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

* 🥕 **Каталог и свои продукты** — поиск, категории, добавление своих позиций с эмодзи.
* 🤖 **Гибкая работа с ИИ** — бесплатный режим из коробки (`free`, без регистрации и ключей) или свой API-ключ (`byok` — OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, Groq и любые OpenAI-совместимые провайдеры).
* 🍳 **Пошаговый режим готовки** — полноэкранные карточки со свайпами, интерактивные таймеры со звуком и вибро-откликом, разметка «что использую / что докупить».
* 🗄️ **Local-first архитектура** — история рецептов в SQLite, настройки и ключи в `tauri-plugin-store`. Сетевые запросы к LLM идут напрямую из Rust без промежуточных серверов.
* 📱 **Нативный Android UX** — синхронизация статус-бара и навигационной панели с темой (System / Light / Dark) через JNI и поддержка edge-to-edge.

<!-- TODO: Добавить 2–3 скриншота интерфейса -->

---

## 🏗 Архитектура

```mermaid
flowchart LR
    UI["Svelte 5 UI"] --> API["Tauri invoke"] --> RUST["Rust Core (ai / db / settings)"]
    RUST --> LLM["Free Gateway / BYOK API"]
    RUST --> STORE[("settings.json")]
    UI -.-> DB[("SQLite")]
    UI -.-> JNI["Android JNI (System UI)"]
```

* **Frontend:** Svelte 5 (Runes), TypeScript, Tailwind CSS v4, bits-ui, lucide-svelte.
* **Backend / Native:** Rust, Tauri v2, reqwest, SQLite (`tauri-plugin-sql`), `tauri-plugin-store`, JNI.

---

## 🚀 Сборка и запуск

**Требования:** Node.js (LTS), Rust и [системные зависимости Tauri v2](https://tauri.app). Для Android дополнительно нужны Android SDK, NDK и JDK 17+.

```bash
# Установка зависимостей и запуск на десктопе
npm install
npm run tauri dev

# Сборка APK под Android (arm64)
rustup target add aarch64-linux-android
npm run android:init
npx tauri android build --apk --target aarch64
```

---

## 📄 Лицензия

Клиентская часть **Sous** распространяется под лицензией **[GNU AGPL-3.0](./LICENSE)** — исходный код полностью открыт для проверки локального хранения и безопасности работы с API-ключами.
