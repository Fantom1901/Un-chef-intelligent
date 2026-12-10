//! Настройки (API-ключ, Base URL, модель) в `tauri-plugin-store`.

use tauri::{AppHandle, Runtime};
use tauri_plugin_store::StoreExt;

use crate::models::{AppSettings, AI_MODE_BYOK, AI_MODE_FREE};

const STORE_FILE: &str = "settings.json";
const SETTINGS_KEY: &str = "settings";

/// Загружает настройки и мягко мигрирует старые конфигурации:
/// если поле `aiMode` в сторе отсутствовало (или пустое), а `apiKey` уже был задан —
/// включаем `byok`, чтобы не сломать существующую конфигурацию. Пустой стор (первый
/// запуск) остаётся в `free`.
pub fn load<R: Runtime>(app: &AppHandle<R>) -> Result<AppSettings, String> {
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    match store.get(SETTINGS_KEY) {
        Some(value) => {
            let mut settings: AppSettings =
                serde_json::from_value(value).map_err(|e| e.to_string())?;
            // `#[serde(default = "default_ai_mode")]` уже подставил "free" при
            // отсутствии поля; отличаем «старую» конфигурацию по непустому ключу.
            if settings.ai_mode.is_empty() {
                settings.ai_mode = AI_MODE_FREE.to_string();
            }
            if settings.ai_mode == AI_MODE_FREE && !settings.api_key.trim().is_empty() {
                settings.ai_mode = AI_MODE_BYOK.to_string();
            }
            Ok(settings)
        }
        None => Ok(AppSettings::default()),
    }
}

#[tauri::command]
pub fn get_settings<R: Runtime>(app: AppHandle<R>) -> Result<AppSettings, String> {
    load(&app)
}

#[tauri::command]
pub fn save_settings<R: Runtime>(app: AppHandle<R>, settings: AppSettings) -> Result<(), String> {
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    let value = serde_json::to_value(&settings).map_err(|e| e.to_string())?;
    store.set(SETTINGS_KEY, value);
    store.save().map_err(|e| e.to_string())
}
