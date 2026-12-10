//! Тест формы JSON-контракта RecipeResponse и логики гибридного AI-режима.
use leftover_chef_lib::models::{AppSettings, RecipeResponse, AI_MODE_BYOK, AI_MODE_FREE, FREE_MODEL};

#[test]
fn recipe_response_parses_extended_contract() {
    let raw = r#"{
        "title": "Омлет",
        "cookingTimeMinutes": 10,
        "usedIngredients": ["яйца"],
        "missingIngredients": [],
        "steps": [{ "title": "Взбить", "text": "Взбить яйца вилкой." }],
        "chefTip": "Не пересушите."
    }"#;
    let recipe: RecipeResponse = serde_json::from_str(raw).expect("валидный JSON рецепта");
    assert_eq!(recipe.title, "Омлет");
    assert_eq!(recipe.steps.len(), 1);
}

#[test]
fn settings_default_to_free_mode() {
    let settings = AppSettings::default();
    assert_eq!(settings.ai_mode, AI_MODE_FREE);
    let (base_url, model, _key) = settings.active();
    assert!(base_url.contains("pollinations"));
    assert_eq!(model, FREE_MODEL);
}

#[test]
fn active_uses_user_values_in_byok() {
    let settings = AppSettings {
        ai_mode: AI_MODE_BYOK.to_string(),
        base_url: "https://api.openai.com/v1".to_string(),
        model: "gpt-4o-mini".to_string(),
        api_key: "sk-test".to_string(),
    };
    let (base_url, model, key) = settings.active();
    assert_eq!(base_url, "https://api.openai.com/v1");
    assert_eq!(model, "gpt-4o-mini");
    assert_eq!(key, "sk-test");
}

#[test]
fn old_settings_without_ai_mode_deserialize_to_free() {
    // Обратная совместимость: поле `aiMode` отсутствовало в старом стор.
    let raw = r#"{"apiKey":"","baseUrl":"https://api.openai.com/v1","model":"gpt-4o-mini"}"#;
    let settings: AppSettings = serde_json::from_str(raw).expect("старый JSON");
    assert_eq!(settings.ai_mode, AI_MODE_FREE);
}
