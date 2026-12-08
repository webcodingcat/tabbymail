import SQLite from "better-sqlite3";
import { Kysely, SqliteDialect, type Generated, type Selectable } from "kysely";
import { Migrator, type Migration } from "kysely/migration";
import { migration0001 } from "./migrations/0001_accounts.js";

export type AccountLanguage = "de" | "en";
export type AccountStateColumn = "invited" | "active" | "deactivated";

/** Booleans are stored as 0 or 1, times as milliseconds since the epoch. */
export interface AccountsTable {
  id: string;
  username: string;
  contact_address: string;
  language: AccountLanguage;
  state: AccountStateColumn;
  is_admin: Generated<number>;
  created_at: number;
  kdf_memory_kib: number | null;
  kdf_passes: number | null;
  kdf_parallelism: number | null;
  kdf_salt: Uint8Array | null;
  /** Encoded Argon2id hash of the authKey. */
  auth_hash: string | null;
  wrapped_account_key: Uint8Array | null;
  wrapped_account_key_recovery: Uint8Array | null;
  recovery_proof_hash: Uint8Array | null;
  key_generation: Generated<number>;
  offline_public_key: Uint8Array | null;
  sharing_public_key: Uint8Array | null;
  wrapped_sharing_private_key: Uint8Array | null;
  totp_secret: Uint8Array | null;
  totp_enabled: Generated<number>;
  second_factor_setup_required: Generated<number>;
  sync_revision: Generated<number>;
  seed_open: Generated<number>;
}

export interface InvitationsTable {
  /** SHA-256 of the token. */
  token_hash: Uint8Array;
  account_id: string;
  created_at: number;
  expires_at: number;
  used_at: number | null;
}

export interface SessionsTable {
  /** SHA-256 of the session token. */
  token_hash: Uint8Array;
  account_id: string;
  csrf_token: string;
  created_at: number;
  last_activity: number;
  with_recovery_code: Generated<number>;
}

export interface DatabaseSchema {
  accounts: AccountsTable;
  invitations: InvitationsTable;
  sessions: SessionsTable;
}

export type AccountRow = Selectable<AccountsTable>;

/**
 * Opens the SQLite database file; ":memory:" for an in-memory database.
 * Every connection, the service's and a command's, sets the same pragmas.
 */
export function openDatabase(file: string): Kysely<DatabaseSchema> {
  const sqlite = new SQLite(file, { timeout: 5000 });
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("secure_delete = ON");
  return new Kysely<DatabaseSchema>({
    dialect: new SqliteDialect({ database: sqlite }),
  });
}

// Migrations are imported modules, applied in name order.
const migrations: Record<string, Migration> = {
  "0001_accounts": migration0001,
};

/** Brings the database schema to the latest migration. */
export async function migrate(db: Kysely<DatabaseSchema>): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(migrations) },
  });
  const { error } = await migrator.migrateToLatest();
  if (error) throw error;
}
