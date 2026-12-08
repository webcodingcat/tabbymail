import { sql, type Kysely } from "kysely";
import type { Migration } from "kysely/migration";

// Accounts, their invitations and their web sessions. Binary values are
// BLOBs, times are milliseconds since the epoch. Columns an account only
// gets at setup (or in a later phase) are nullable or have a default.
export const migration0001: Migration = {
  async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .createTable("accounts")
      .addColumn("id", "text", (c) => c.primaryKey())
      .addColumn("username", "text", (c) => c.notNull())
      .addColumn("contact_address", "text", (c) => c.notNull())
      .addColumn("language", "text", (c) =>
        c.notNull().check(sql`language in ('de', 'en')`),
      )
      .addColumn("state", "text", (c) =>
        c.notNull().check(sql`state in ('invited', 'active', 'deactivated')`),
      )
      .addColumn("is_admin", "integer", (c) => c.notNull().defaultTo(0))
      .addColumn("created_at", "integer", (c) => c.notNull())
      .addColumn("kdf_memory_kib", "integer")
      .addColumn("kdf_passes", "integer")
      .addColumn("kdf_parallelism", "integer")
      .addColumn("kdf_salt", "blob")
      .addColumn("auth_hash", "text")
      .addColumn("wrapped_account_key", "blob")
      .addColumn("wrapped_account_key_recovery", "blob")
      .addColumn("recovery_proof_hash", "blob")
      .addColumn("key_generation", "integer", (c) => c.notNull().defaultTo(1))
      .addColumn("offline_public_key", "blob")
      .addColumn("sharing_public_key", "blob")
      .addColumn("wrapped_sharing_private_key", "blob")
      .addColumn("totp_secret", "blob")
      .addColumn("totp_enabled", "integer", (c) => c.notNull().defaultTo(0))
      .addColumn("second_factor_setup_required", "integer", (c) =>
        c.notNull().defaultTo(0),
      )
      .addColumn("sync_revision", "integer", (c) => c.notNull().defaultTo(0))
      .addColumn("seed_open", "integer", (c) => c.notNull().defaultTo(0))
      .execute();
    await sql`create unique index accounts_username_lower on accounts (lower(username))`.execute(
      db,
    );

    await db.schema
      .createTable("invitations")
      .addColumn("token_hash", "blob", (c) => c.primaryKey())
      .addColumn("account_id", "text", (c) =>
        c.notNull().references("accounts.id").onDelete("cascade"),
      )
      .addColumn("created_at", "integer", (c) => c.notNull())
      .addColumn("expires_at", "integer", (c) => c.notNull())
      .addColumn("used_at", "integer")
      .execute();
    await db.schema
      .createIndex("invitations_account")
      .on("invitations")
      .column("account_id")
      .execute();

    await db.schema
      .createTable("sessions")
      .addColumn("token_hash", "blob", (c) => c.primaryKey())
      .addColumn("account_id", "text", (c) =>
        c.notNull().references("accounts.id").onDelete("cascade"),
      )
      .addColumn("csrf_token", "text", (c) => c.notNull())
      .addColumn("created_at", "integer", (c) => c.notNull())
      .addColumn("last_activity", "integer", (c) => c.notNull())
      .addColumn("with_recovery_code", "integer", (c) =>
        c.notNull().defaultTo(0),
      )
      .execute();
    await db.schema
      .createIndex("sessions_account")
      .on("sessions")
      .column("account_id")
      .execute();
  },
};
