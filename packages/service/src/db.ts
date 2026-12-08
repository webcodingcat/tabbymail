import SQLite from "better-sqlite3";
import { Kysely, SqliteDialect, type Generated, type Selectable } from "kysely";
import { Migrator, type Migration } from "kysely/migration";
import { migration0001 } from "./migrations/0001_accounts.js";
import { migration0002 } from "./migrations/0002_devices.js";
import { migration0003 } from "./migrations/0003_recovery.js";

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
  /** The time step of the last accepted second-factor code. */
  totp_last_step: number | null;
  /** Set by a sign-in with the recovery code until a new second factor is connected. */
  recovery_sign_in_open: Generated<number>;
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

export interface ResetTokensTable {
  /** SHA-256 of the token. */
  token_hash: Uint8Array;
  account_id: string;
  created_at: number;
  expires_at: number;
  used_at: number | null;
  failed_attempts: Generated<number>;
}

export interface AddressChangesTable {
  /** SHA-256 of the token. */
  token_hash: Uint8Array;
  account_id: string;
  new_address: string;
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

/** Client kinds; the built-in row is `desktop` with sign-in method `password`. */
export interface ClientsTable {
  id: string;
  kind: string;
  name: string;
  sign_in_method: string;
}

export type DeviceStateColumn = "active" | "locked" | "paused";

export interface DevicesTable {
  id: string;
  account_id: string;
  client_id: string;
  name: string;
  /** SHA-256 of the device credential. */
  credential_hash: Uint8Array;
  device_key: Uint8Array;
  state: DeviceStateColumn;
  first_sign_in: number;
  last_contact: number;
}

export interface ItemsTable {
  account_id: string;
  collection: string;
  item_id: string;
  revision: number;
  deleted: number;
  envelope: Uint8Array;
  key_generation: number;
}

export interface DatabaseSchema {
  accounts: AccountsTable;
  invitations: InvitationsTable;
  reset_tokens: ResetTokensTable;
  address_changes: AddressChangesTable;
  sessions: SessionsTable;
  clients: ClientsTable;
  devices: DevicesTable;
  items: ItemsTable;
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
  "0002_devices": migration0002,
  "0003_recovery": migration0003,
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
