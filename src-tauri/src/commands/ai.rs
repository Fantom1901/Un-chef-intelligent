//! Запрос к OpenAI-compatible API и строгая валидация ответа.
//! Один повтор при невалидном JSON + человекочитаемые сообщения об ошибках.

use std::time::Duration;

use serde_json::{json, Value};
use tauri::{AppHandle, Runtime};

use crate::commands::settings;
use crate::models::{AppSettings, RecipeRequest, RecipeResponse};

const SYSTEM_PROMPT: &str = "Ты — опытный шеф-повар. Пользователь называет продукты, которые у него есть. \
Придумай один рецепт, максимально используя эти продукты. \
Отвечай СТРОГО одним JSON-объектом без markdown и пояснений со следующими полями: \
title (string), cookingTimeMinutes (integer), usedIngredients (string[]), \
missingIngredients (string[]), steps (object[]), chefTip (string). \
Каждый элемент steps — это объект с полями: \
title (string, короткий заголовок этапа в 2-4 слова, например «Нарезка овощей», «Обжарка на сковороде»), \
text (string, подробное и понятное описание одного действия), \
timerSeconds (integer, длительность временного процесса в СЕКУНДАХ — указывай ВСЕГДА, когда на шаге что-то варят, жарят, тушат, запекают, настаивают или маринуют; иначе не указывай это поле), \
timerLabel (string, короткая подпись таймера, например «Тушение рагу» — только вместе с timerSeconds). \
КРИТИЧЕСКИ ВАЖНО про поле text: каждый шаг показывается пользователю на отдельном полноэкранном слайде, \
поэтому НЕ пиши односложные отписки вроде «Пожарьте яйца» или «Нарежьте овощи». \
Каждый шаг должен быть развёрнутым и содержать ВСЕ три составляющие: \
(1) действие и технику — на какой сковороде/посуде готовить, на каком огне (слабом, среднем, сильном), сколько масла или воды добавить; \
(2) процесс — как именно выкладывать продукты, нужно ли перемешивать, накрывать крышкой, в каком порядке закладывать; \
(3) признак готовности и кулинарный нюанс — как визуально и по текстуре понять, что этап завершён идеально (цвет, консистенция, аромат, звук), и чего избегать, чтобы не испортить блюдо. \
Целевой объём text — 35-65 слов (3-4 полных предложения) на каждый шаг. \
Не объединяй несколько несвязанных действий в один шаг и не дроби их слишком мелко. \
Пиши на русском языке.";

/// Добавляется к системному промпту при повторной попытке после невалидного ответа.
const RETRY_NUDGE: &str = "Напоминание: ответ должен быть ОДНИМ валидным JSON-объектом строго по схеме, без markdown, без пояснений и без лишних полей. Каждый элемент steps — объект с полями title, text и (при временном процессе) timerSeconds и timerLabel. Поле text каждого шага — развёрнутое, на 35-65 слов (3-4 предложения): техника и посуда, интенсивность огня, процесс и порядок закладки, визуальный признак готовности и кулинарный нюанс. Никаких односложных шагов.";

/// Первая попытка + один повтор при невалидном JSON.
const MAX_ATTEMPTS: usize = 2;

/// Таймаут на установку соединения — недоступный хост отсекается быстро.
const CONNECT_TIMEOUT_SECS: u64 = 20;
/// Общий таймаут запроса: с большим запасом для «медленных» reasoning-моделей (Gemini 3.x и др.).
const REQUEST_TIMEOUT_SECS: u64 = 300;

/// Таймаут запроса в бесплатном режиме: шлюз Pollinations строго лимитирует
/// 1 запрос в 45 секунд, поэтому нет смысла ждать дольше.
const FREE_REQUEST_TIMEOUT_SECS: u64 = 60;

/// Префикс ошибки бесплатного шлюза (лимиты/перегрузка). Фронтенд по нему
/// предлагает подождать 45 секунд или переключиться на свой API-ключ.
pub const FREE_LIMIT_PREFIX: &str = "FREE_LIMIT:";

fn build_user_prompt(request: &RecipeRequest) -> String {
    let mut prompt = format!("Мои продукты: {}.", request.ingredients.join(", "));
    if let Some(servings) = request.servings {
        prompt.push_str(&format!(" Порций: {servings}."));
    }
    if let Some(notes) = request.notes.as_deref().filter(|n| !n.trim().is_empty()) {
        prompt.push_str(&format!(" Пожелания: {notes}."));
    }
    prompt
}

/// Убирает возможные ```json ... ``` обёртки, которые добавляют некоторые модели.
fn strip_code_fence(content: &str) -> &str {
    let trimmed = content.trim();
    let Some(rest) = trimmed.strip_prefix("```") else {
        return trimmed;
    };
    let rest = rest.strip_prefix("json").unwrap_or(rest);
    rest.trim().strip_suffix("```").unwrap_or(rest).trim()
}

/// Готовит сырой контент модели к `serde_json::from_str`: снимает маркдаун-обёртку
/// и отрезает текст до/после JSON (от первой `{` до последней `}`). Многие шлюзы и
/// модели без строгого `json_object` (в т.ч. Anthropic) добавляют пояснения вокруг.
fn extract_json(content: &str) -> &str {
    let stripped = strip_code_fence(content);
    match (stripped.find('{'), stripped.rfind('}')) {
        (Some(start), Some(end)) if start < end => &stripped[start..=end],
        _ => stripped,
    }
}

/// Anthropic-совместимый слой (`api.anthropic.com`) отвечает `HTTP 400`, если в
/// теле запроса передан `response_format: { "type": "json_object" }`. Для таких
/// провайдеров поле не добавляем — полагаемся на системный промпт и JSON-парсер.
fn supports_response_format(base_url: &str) -> bool {
    !base_url.to_ascii_lowercase().contains("anthropic.com")
}

/// Склейка `{base_url}/chat/completions` без двойного слэша.
fn chat_completions_url(base_url: &str) -> String {
    format!("{}/chat/completions", base_url.trim_end_matches('/'))
}

/// Короткий фрагмент сырого ответа (первые ~120 символов) для сообщений об ошибке,
/// чтобы не терять реальную причину (текст/HTML вместо JSON).
fn snippet(raw: &str) -> String {
    let trimmed = raw.trim();
    let short: String = trimmed.chars().take(120).collect();
    if trimmed.chars().count() > 120 {
        format!("{short}…")
    } else {
        short
    }
}

fn validate(recipe: &RecipeResponse) -> Result<(), String> {
    if recipe.title.trim().is_empty() {
        return Err("В ответе модели пустое название рецепта".into());
    }
    if recipe.steps.is_empty() {
        return Err("В ответе модели нет шагов приготовления".into());
    }
    if recipe.steps.iter().any(|step| step.text.trim().is_empty()) {
        return Err("В ответе модели есть шаг с пустым описанием".into());
    }
    if recipe.cooking_time_minutes == 0 {
        return Err("В ответе модели некорректное время приготовления".into());
    }
    Ok(())
}

/// Ошибка одной попытки: `Fatal` — повторять бессмысленно, `Invalid` — можно повторить.
enum AttemptError {
    Fatal(String),
    Invalid(String),
}

/// Один запрос к API + парсинг + валидация.
async fn call_and_parse(
    client: &reqwest::Client,
    url: &str,
    api_key: &str,
    model: &str,
    system: &str,
    user: &str,
    free_mode: bool,
) -> Result<RecipeResponse, AttemptError> {
    let mut body = json!({
        "model": model,
        "temperature": 0.7,
        "messages": [
            { "role": "system", "content": system },
            { "role": "user", "content": user }
        ]
    });

    // Anthropic-совместимый слой не принимает `response_format` — полагаемся на промпт.
    if supports_response_format(url) {
        body["response_format"] = json!({ "type": "json_object" });
    }

    let response = client
        .post(url)
        .bearer_auth(api_key)
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            // Сначала connect: недоступный/неверный хост и connect-таймаут.
            if e.is_connect() {
                if free_mode {
                    AttemptError::Fatal(format!(
                        "{FREE_LIMIT_PREFIX} Бесплатный шлюз недоступен. Проверьте интернет или подключите свой API-ключ. ({e})"
                    ))
                } else {
                    AttemptError::Fatal(format!(
                        "Не удалось подключиться к серверу. Проверьте Base URL и интернет. ({e})"
                    ))
                }
            } else if e.is_timeout() {
                if free_mode {
                    AttemptError::Fatal(format!(
                        "{FREE_LIMIT_PREFIX} Бесплатный сервер не ответил вовремя (лимит — 1 запрос в 45 сек или перегрузка). Подождите немного или подключите свой API-ключ."
                    ))
                } else {
                    AttemptError::Fatal(format!(
                        "Превышено время ожидания ответа от модели (более {REQUEST_TIMEOUT_SECS} c). \
У моделей с «размышлением» (Gemini 3.x и др.) ответ может готовиться долго — \
попробуйте ещё раз или выберите более быструю модель."
                    ))
                }
            } else if free_mode {
                AttemptError::Fatal(format!(
                    "{FREE_LIMIT_PREFIX} Сетевая ошибка бесплатного шлюза: {e}"
                ))
            } else {
                AttemptError::Fatal(format!("Сетевая ошибка: {e}"))
            }
        })?;

    let status = response.status();
    // Сначала всегда читаем тело как текст: это избавляет от «слепого»
    // `error decoding response body` и позволяет показать реальный ответ шлюза
    // (Pollinations legacy при нагрузке/на /models отдаёт текстовую заглушку вместо JSON).
    let raw_text = response
        .text()
        .await
        .map_err(|e| AttemptError::Fatal(format!("Не удалось прочитать ответ API: {e}")))?;

    if !status.is_success() {
        // Лимиты/перегрузка бесплатного шлюза: 402 (оплата/квота), 413 (слишком длинный
        // ответ/запрос), 422 (необработанный контент/обрезано), 429 (частота), 5xx (сбой).
        if free_mode && matches!(status.as_u16(), 402 | 413 | 422 | 429 | 502..=504) {
            return Err(AttemptError::Fatal(format!(
                "{FREE_LIMIT_PREFIX} Бесплатный сервер занят или сработал лимит (1 запрос в 45 сек). \
Подождите немного или подключите свой API-ключ. ({status}) {}",
                snippet(&raw_text)
            )));
        }
        let hint = match status.as_u16() {
            401 | 403 => "Проверьте API-ключ в настройках",
            404 => "Проверьте Base URL и название модели",
            429 => "Слишком много запросов — подождите немного",
            500..=599 => "Сбой на стороне провайдера — попробуйте позже",
            _ => "Неожиданный ответ сервера",
        };
        return Err(AttemptError::Fatal(format!(
            "Ошибка API ({status}): {hint}. {}",
            snippet(&raw_text)
        )));
    }

    let payload: Value = serde_json::from_str(&raw_text).map_err(|e| {
        AttemptError::Fatal(format!(
            "Шлюз вернул не JSON ({}). Ответ: {}",
            e,
            snippet(&raw_text)
        ))
    })?;

    // `choices[0].message.content` может отсутствовать или быть null — тогда пробуем
    // считать весь текст ответа контентом (на случай текстового ответа шлюза).
    let content = payload["choices"][0]["message"]["content"]
        .as_str()
        .map(str::to_string)
        .unwrap_or_else(|| raw_text.clone());

    let recipe: RecipeResponse = serde_json::from_str(extract_json(&content))
        .map_err(|e| AttemptError::Invalid(format!("Ответ модели не соответствует схеме: {e}")))?;

    validate(&recipe).map_err(AttemptError::Invalid)?;

    Ok(recipe)
}

#[tauri::command]
pub async fn generate_recipe<R: Runtime>(
    app: AppHandle<R>,
    request: RecipeRequest,
) -> Result<RecipeResponse, String> {
    if request.ingredients.is_empty() {
        return Err("Выберите хотя бы один продукт".into());
    }

    let settings = settings::load(&app)?;
    let free_mode = settings.is_free();
    let (base_url, model, api_key) = settings.active();
    let api_key = api_key.trim();

    // В BYOK-режиме ключ обязателен; во free используется заглушка шлюза.
    if !free_mode && api_key.is_empty() {
        return Err("Не задан API-ключ. Укажите его в настройках".into());
    }

    let url = chat_completions_url(base_url);
    let user_prompt = build_user_prompt(&request);
    let timeout_secs = if free_mode {
        FREE_REQUEST_TIMEOUT_SECS
    } else {
        REQUEST_TIMEOUT_SECS
    };

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(CONNECT_TIMEOUT_SECS))
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .map_err(|e| e.to_string())?;

    let mut last_error = String::from("Модель не вернула валидный рецепт");

    for attempt in 0..MAX_ATTEMPTS {
        let system = if attempt == 0 {
            SYSTEM_PROMPT.to_string()
        } else {
            format!("{SYSTEM_PROMPT} {RETRY_NUDGE}")
        };

        match call_and_parse(&client, &url, api_key, model, &system, &user_prompt, free_mode).await {
            Ok(recipe) => return Ok(recipe),
            Err(AttemptError::Fatal(message)) => return Err(message),
            Err(AttemptError::Invalid(message)) => last_error = message,
        }
    }

    Err(format!("{last_error}. Попробуйте сгенерировать ещё раз."))
}

/* ------------------------- Настройки: проверка связи ------------------------- */

/// GET `{base_url}/models` — возвращает список id моделей провайдера.
/// Тело читается как текст: некоторые шлюзы (в т.ч. `text.pollinations.ai`) на `/models`
/// отдают plain-text/HTML со статусом 200, что ломает прямой `.json()`.
async fn fetch_models(base_url: &str, api_key: &str) -> Result<Vec<String>, String> {
    let url = format!("{}/models", base_url.trim_end_matches('/'));
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .get(&url)
        .bearer_auth(api_key)
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                "Превышено время ожидания ответа".to_string()
            } else if e.is_connect() {
                format!("Не удалось подключиться. Проверьте Base URL и интернет. ({e})")
            } else {
                format!("Сетевая ошибка: {e}")
            }
        })?;

    let status = response.status();
    let raw_text = response
        .text()
        .await
        .map_err(|e| format!("Не удалось прочитать ответ: {e}"))?;

    if !status.is_success() {
        let hint = match status.as_u16() {
            401 | 403 => "Неверный API-ключ",
            404 => "Проверьте Base URL",
            402 | 413 | 422 | 429 | 502..=504 => "Сработал лимит или шлюз перегружен",
            _ => "Сервер вернул ошибку",
        };
        return Err(format!("{hint} ({status}). {}", snippet(&raw_text)));
    }

    // Мягкий разбор: шлюз может вернуть не-JSON (текстовая заглушка) — не падаем.
    let payload: Value = match serde_json::from_str(&raw_text) {
        Ok(value) => value,
        Err(_) => {
            return Err(format!(
                "Провайдер не отдал список моделей в формате JSON. Ответ: {}",
                snippet(&raw_text)
            ));
        }
    };

    Ok(payload["data"]
        .as_array()
        .map(|items| {
            items
                .iter()
                .filter_map(|item| item["id"].as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default())
}

/// Лёгкая проверка доступности бесплатного шлюза через `POST /chat/completions`
/// (короткий «ping»). Устойчива к нестандартной схеме `/models` у legacy-шлюза.
async fn ping_free_gateway(base_url: &str, model: &str, api_key: &str) -> Result<String, String> {
    let url = chat_completions_url(base_url);
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(CONNECT_TIMEOUT_SECS))
        .timeout(Duration::from_secs(FREE_REQUEST_TIMEOUT_SECS))
        .build()
        .map_err(|e| e.to_string())?;

    let body = json!({
        "model": model,
        "messages": [{ "role": "user", "content": "ping" }],
        "max_tokens": 5
    });

    let response = client
        .post(&url)
        .bearer_auth(api_key)
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            if e.is_connect() {
                format!("Не удалось подключиться к шлюзу. Проверьте интернет. ({e})")
            } else if e.is_timeout() {
                "Шлюз не ответил вовремя — возможно, сработал лимит (1 запрос в 45 сек) или он перегружен. Подождите немного или подключите свой ключ.".to_string()
            } else {
                format!("Сетевая ошибка: {e}")
            }
        })?;

    let status = response.status();
    let raw_text = response
        .text()
        .await
        .map_err(|e| format!("Не удалось прочитать ответ: {e}"))?;

    if matches!(status.as_u16(), 402 | 413 | 422 | 429 | 502..=504) {
        return Ok(
            "Шлюз Pollinations.ai доступен, но сейчас сработал лимит (1 запрос в 45 сек) или он перегружен. Подождите немного или подключите свой ключ.".to_string(),
        );
    }
    if !status.is_success() {
        return Err(format!("Шлюз вернул ошибку ({status}). {}", snippet(&raw_text)));
    }

    // Гибкий разбор: наличие непустого `choices[0].message.content` = связь ок.
    let payload: Value = serde_json::from_str(&raw_text)
        .map_err(|e| format!("Шлюз вернул не JSON ({}). Ответ: {}", e, snippet(&raw_text)))?;
    let content = payload["choices"][0]["message"]["content"]
        .as_str()
        .unwrap_or_default();
    if content.trim().is_empty() {
        return Err(format!(
            "Шлюз ответил, но без содержимого. Ответ: {}",
            snippet(&raw_text)
        ));
    }

    Ok("Шлюз Pollinations.ai на связи — бесплатный режим готов к работе.".to_string())
}

/// Проверка соединения с провайдером (кнопка «Проверить» в настройках).
#[tauri::command]
pub async fn check_connection(settings: AppSettings) -> Result<String, String> {
    let (base_url, model, api_key) = settings.active();
    let api_key = api_key.trim();

    // В бесплатном режиме `/models` legacy-шлюза отдаёт plain-text — проверяем
    // доступность лёгким «ping» через `/chat/completions`.
    if settings.is_free() {
        return ping_free_gateway(base_url, model, api_key).await;
    }

    if api_key.is_empty() {
        return Err("Не задан API-ключ".into());
    }
    let models = fetch_models(base_url, api_key).await?;
    Ok(format!(
        "Соединение установлено. Доступно моделей: {}",
        models.len()
    ))
}

/// Список доступных моделей провайдера (для выбора в настройках).
#[tauri::command]
pub async fn list_models(settings: AppSettings) -> Result<Vec<String>, String> {
    // В бесплатном режиме доступна одна фиксированная модель — без сетевого запроса.
    if settings.is_free() {
        return Ok(vec![crate::models::FREE_MODEL.to_string()]);
    }
    if settings.api_key.trim().is_empty() {
        return Err("Не задан API-ключ".into());
    }
    fetch_models(&settings.base_url, settings.api_key.trim()).await
}

#[cfg(test)]
mod tests {
    use super::*;

    const RECIPE_JSON: &str = r#"{"title":"Омлет","cookingTimeMinutes":10,"usedIngredients":["яйца"],"missingIngredients":[],"steps":[{"title":"Взбить","text":"Взбить яйца вилкой до однородности."}],"chefTip":"Не пересушите."}"#;

    #[test]
    fn extract_json_strips_code_fence() {
        let raw = format!("```json\n{RECIPE_JSON}\n```");
        assert_eq!(extract_json(&raw), RECIPE_JSON);
    }

    #[test]
    fn extract_json_trims_surrounding_text() {
        let raw = format!("Вот твой рецепт:\n{RECIPE_JSON}\nНадеюсь, понравится!");
        assert_eq!(extract_json(&raw), RECIPE_JSON);
    }

    #[test]
    fn extract_json_passthrough_plain_object() {
        assert_eq!(extract_json(RECIPE_JSON), RECIPE_JSON);
    }

    #[test]
    fn snippet_limits_length_with_ellipsis() {
        let long = "x".repeat(200);
        let s = snippet(&long);
        assert!(s.ends_with('…'));
        assert_eq!(s.chars().count(), 121); // 120 символов + многоточие
        assert_eq!(snippet("коротко"), "коротко");
    }

    #[test]
    fn anthropic_gateway_skips_response_format() {
        assert!(!supports_response_format("https://api.anthropic.com/v1/"));
        assert!(supports_response_format("https://text.pollinations.ai/openai/v1"));
        assert!(supports_response_format("https://api.openai.com/v1"));
    }

    #[test]
    fn chat_url_has_no_double_slash() {
        assert_eq!(
            chat_completions_url("https://api.anthropic.com/v1/"),
            "https://api.anthropic.com/v1/chat/completions"
        );
        assert_eq!(
            chat_completions_url("https://text.pollinations.ai/openai/v1"),
            "https://text.pollinations.ai/openai/v1/chat/completions"
        );
    }

    /// Полный путь парсинга как в `call_and_parse`: контент — строка с JSON-рецептом
    /// (реальный ответ `text.pollinations.ai`, где `steps` могут быть строками).
    #[test]
    fn parses_string_content_with_legacy_string_steps() {
        let payload: Value = serde_json::from_str(
            r#"{"choices":[{"message":{"content":"{\"title\":\"Яичница\",\"cookingTimeMinutes\":12,\"usedIngredients\":[\"яйца\"],\"missingIngredients\":[],\"steps\":[\"Нарежьте помидоры.\",\"Обжарьте и добавьте яйца.\"],\"chefTip\":\"Готовьте под крышкой.\"}"}}]}"#,
        )
        .expect("валидный ответ шлюза");
        let content = payload["choices"][0]["message"]["content"]
            .as_str()
            .unwrap_or_default();
        let recipe: RecipeResponse =
            serde_json::from_str(extract_json(content)).expect("рецепт парсится");
        assert_eq!(recipe.title, "Яичница");
        assert_eq!(recipe.steps.len(), 2);
    }
}

