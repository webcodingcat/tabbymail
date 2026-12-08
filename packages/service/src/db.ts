import SQLite from "better-sqlite3";
import { Kysely, SqliteDialect } from "kysely";
import { Migrator, type Migration } from "kysely/migration";

// Tables follow with the phase that first stores data.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DatabaseSchema {}

/** Opens the SQLite database file; ":memory:" for an in-memory database. */
export function openDatabase(file: string): Kysely<DatabaseSchema> {
  return new Kysely<DatabaseSchema>({
    dialect: new SqliteDialect({ database: new SQLite(file) }),
  });
}

// Migrations are imported modules, applied in name order.
const migrations: Record<string, Migration> = {};

/** Brings the database schema to the latest migration. */
export async function migrate(db: Kysely<DatabaseSchema>): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(migrations) },
  });
  const { error } = await migrator.migrateToLatest();
  if (error) throw error;
}
