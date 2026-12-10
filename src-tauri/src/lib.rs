mod commands;
pub mod models;

use commands::{ai, db, settings, system_ui};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(db::DB_URL, db::migrations())
                .build(),
        )
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
            ai::generate_recipe,
            ai::check_connection,
            ai::list_models,
            settings::get_settings,
            settings::save_settings,
            system_ui::set_system_theme,
        ])
        .run(tauri::generate_context!())
        .expect("ошибка запуска приложения Tauri");
}
