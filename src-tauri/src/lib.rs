use tauri_plugin_sql::Migration;

/// SQLite connection string shared with the frontend (`Database.load`).
const DATABASE_URL: &str = "sqlite:calendario.db";

/// Schema migrations, applied in order by `tauri-plugin-sql` when the database is loaded.
/// Each feature appends its own migrations here; never edit a migration once released.
fn migrations() -> Vec<Migration> {
  vec![]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(
      tauri_plugin_sql::Builder::default()
        .add_migrations(DATABASE_URL, migrations())
        .build(),
    )
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
