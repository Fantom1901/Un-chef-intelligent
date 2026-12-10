//! Синхронизация темы системных панелей Android (статус-бар, навигация)
//! с темой приложения.
//!
//! Официального `tauri-plugin-status-bar` не существует, поэтому используем
//! публичный API Tauri v2: `Webview::with_webview(|w| w.jni_handle().exec(..))`
//! даёт JNI-окружение и Java-объект текущей Activity, и мы вызываем статический
//! метод `MainActivity.setSystemTheme(boolean)`.
//!
//! На не-Android платформах команда становится no-op, поэтому один и тот же
//! фронтенд-код работает и на десктопе, и в браузере.

use tauri::{AppHandle, Runtime};

/// Метка главного (и единственного) окна приложения — см. `tauri.conf.json`.
#[cfg(target_os = "android")]
const MAIN_WINDOW: &str = "main";

/// Флаг «светлая тема»: true — светлый фон (тёмные иконки),
/// false — тёмный фон (светлые иконки).
#[tauri::command]
pub fn set_system_theme<R: Runtime>(app: AppHandle<R>, light: bool) -> Result<(), String> {
    #[cfg(target_os = "android")]
    apply_android(&app, light);

    #[cfg(not(target_os = "android"))]
    let _ = (&app, light);

    Ok(())
}

#[cfg(target_os = "android")]
fn apply_android<R: Runtime>(app: &AppHandle<R>, light: bool) {
    use tauri::Manager;

    // JNI-вызов идёт на потоке WebView; ошибки не критичны — тема всего лишь
    // не синхронизируется, интерфейс продолжает работать.
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.with_webview(move |platform_webview| {
            platform_webview.jni_handle().exec(move |env, activity, _webview| {
                let _ = call_set_system_theme(env, activity, light);
            });
        });
    }
}

/// Вызывает `MainActivity.setSystemTheme(Z)V` через JNI.
#[cfg(target_os = "android")]
fn call_set_system_theme(
    env: &mut jni::JNIEnv<'_>,
    activity: &jni::objects::JObject<'_>,
    light: bool,
) -> Result<(), String> {
    use jni::{objects::JValue, signature::{Primitive, ReturnType}};

    let class = env
        .get_object_class(activity)
        .map_err(|e| format!("jni: get_object_class failed: {e}"))?;
    let method = env
        .get_static_method_id(&class, "setSystemTheme", "(Z)V")
        .map_err(|e| format!("jni: setSystemTheme not found: {e}"))?;

    let args = [JValue::Bool(light as u8).as_jni()];
    // `call_static_method_unchecked` помечен unsafe: сигнатура метода задаётся
    // вручную и должна совпадать с реальным Java-методом `(Z)V`.
    unsafe {
        env.call_static_method_unchecked(
            &class,
            &method,
            ReturnType::Primitive(Primitive::Void),
            &args,
        )
        .map_err(|e| format!("jni: setSystemTheme call failed: {e}"))?;
    }

    Ok(())
}


