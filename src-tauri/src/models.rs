//! Rust-зеркало TS-типов из `src/lib/types/recipe.ts`.
//! JSON-поля — camelCase, значения enum — lowercase.

// Часть типов пока не используется (появится в Фазах 2–3), но обязана зеркалить TS.
#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum IngredientCategory {
    Vegetables,
    Fruits,
    Meat,
    Fish,
    Dairy,
    Grains,
    Pantry,
    Other,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Ingredient {
    pub id: String,
    pub name: String,
    pub emoji: String,
    pub category: IngredientCategory,
    pub is_custom: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecipeRequest {
    pub ingredients: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub servings: Option<u8>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
}

/// Один шаг приготовления. Показывается на отдельном полноэкранном слайде,
/// поэтому хранит короткий заголовок и, при наличии временного процесса, таймер.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecipeStep {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    pub text: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timer_seconds: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timer_label: Option<String>,
}

/// Сырой шаг: поддерживает и новый объект, и старую голую строку (`string[]`).
#[derive(Debug, Clone, Deserialize)]
#[serde(untagged)]
enum RecipeStepRaw {
    Text(String),
    Step(RecipeStep),
}

impl From<RecipeStepRaw> for RecipeStep {
    fn from(raw: RecipeStepRaw) -> Self {
        match raw {
            RecipeStepRaw::Text(text) => RecipeStep {
                title: None,
                text,
                timer_seconds: None,
                timer_label: None,
            },
            RecipeStepRaw::Step(step) => step,
        }
    }
}

fn deserialize_steps<'de, D>(deserializer: D) -> Result<Vec<RecipeStep>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = Vec::<RecipeStepRaw>::deserialize(deserializer)?;
    Ok(raw.into_iter().map(RecipeStep::from).collect())
}

/// Строгий формат ответа LLM. Лишние/недостающие поля — ошибка парсинга.
/// `steps` принимает и объекты (актуальный контракт), и строки (старые рецепты).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RecipeResponse {
    pub title: String,
    pub cooking_time_minutes: u32,
    pub used_ingredients: Vec<String>,
    pub missing_ingredients: Vec<String>,
    #[serde(deserialize_with = "deserialize_steps")]
    pub steps: Vec<RecipeStep>,
    pub chef_tip: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedRecipe {
    pub id: i64,
    pub created_at: String,
    pub request: RecipeRequest,
    pub recipe: RecipeResponse,
}

/// Режим работы ИИ: «бесплатно из коробки» через открытый шлюз или свой API-ключ.
pub const AI_MODE_FREE: &str = "free";
pub const AI_MODE_BYOK: &str = "byok";

/// Публичный бесплатный шлюз Pollinations (OpenAI-compatible, Classic API).
pub const FREE_BASE_URL: &str = "https://text.pollinations.ai/openai/v1";
pub const FREE_MODEL: &str = "openai";
/// Заглушка вместо ключа: free-шлюз не требует валидного API-ключа.
pub const FREE_API_KEY: &str = "free-pollinations";

fn default_ai_mode() -> String {
    AI_MODE_FREE.to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub api_key: String,
    pub base_url: String,
    pub model: String,
    /// `"free"` — бесплатный шлюз из коробки, `"byok"` — свой API-ключ.
    /// По умолчанию `"free"`; миграция со старых конфигураций — в `commands::settings::load`.
    #[serde(default = "default_ai_mode")]
    pub ai_mode: String,
}

impl AppSettings {
    /// Активная тройка провайдера `(base_url, model, api_key)` с учётом режима.
    /// В `free` — константы шлюза Pollinations; в `byok` — пользовательские значения
    /// (они всегда сохраняются в сторе и не затираются при переключении режима).
    pub fn active(&self) -> (&str, &str, &str) {
        if self.ai_mode == AI_MODE_FREE {
            (FREE_BASE_URL, FREE_MODEL, FREE_API_KEY)
        } else {
            (self.base_url.as_str(), self.model.as_str(), self.api_key.as_str())
        }
    }

    pub fn is_free(&self) -> bool {
        self.ai_mode == AI_MODE_FREE
    }
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            api_key: String::new(),
            base_url: "https://api.openai.com/v1".into(),
            model: "gpt-4o-mini".into(),
            ai_mode: default_ai_mode(),
        }
    }
}
