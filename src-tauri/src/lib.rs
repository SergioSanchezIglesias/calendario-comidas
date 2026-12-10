use tauri_plugin_sql::{Migration, MigrationKind};

/// SQLite connection string shared with the frontend (`Database.load`).
const DATABASE_URL: &str = "sqlite:calendario.db";

/// Schema migrations, applied in order by `tauri-plugin-sql` when the database is loaded.
/// Each feature appends its own migrations here; never edit a migration once released.
fn migrations() -> Vec<Migration> {
  vec![Migration {
    version: 1,
    description: "create_ingredients",
    // `name_key` is the comparison key built by the frontend (lower-cased, without accents, keeping "ñ").
    sql: "CREATE TABLE ingredients (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        name_key TEXT NOT NULL UNIQUE,
        unit_type TEXT NOT NULL CHECK (unit_type IN ('mass','volume','unit'))
      );",
    kind: MigrationKind::Up,
  }, Migration {
    version: 2,
    description: "create_dishes",
    // `ingredients` holds the lines of the dish as a JSON array
    // (`[{"ingredientId","quantity","unit"}]`), so a dish and its lines are saved by one statement:
    // the plugin carries no transaction between `execute` calls.
    sql: "CREATE TABLE dishes (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        name_key TEXT NOT NULL UNIQUE,
        ingredients TEXT NOT NULL CHECK (json_valid(ingredients))
      );",
    kind: MigrationKind::Up,
  }, Migration {
    version: 3,
    description: "create_planned_meals",
    // `date` is a local calendar day, 'YYYY-MM-DD'. A day holds a dish at most once.
    // `dish_id` has no foreign key: the app unplans a dish before deleting it, and the calendar
    // ignores meals whose dish no longer exists.
    sql: "CREATE TABLE planned_meals (
        id TEXT PRIMARY KEY NOT NULL,
        date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        dish_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        UNIQUE (date, dish_id)
      );
      CREATE INDEX planned_meals_dish_id ON planned_meals (dish_id);",
    kind: MigrationKind::Up,
  }]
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
