import type { Kysely } from "kysely";
import type { Migration } from "kysely/migration";

// Password reset links, waiting contact address changes, and the account
// columns of the second factor's last accepted step and of an unfinished
// sign-in with the recovery code.
export const migration0003: Migration = {
  async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .createTable("reset_tokens")
      .addColumn("token_hash", "blob", (c) => c.primaryKey())
      .addColumn("account_id", "text", (c) =>
        c.notNull().references("accounts.id").onDelete("cascade"),
      )
      .addColumn("created_at", "integer", (c) => c.notNull())
      .addColumn("expires_at", "integer", (c) => c.notNull())
      .addColumn("used_at", "integer")
      .addColumn("failed_attempts", "integer", (c) => c.notNull().defaultTo(0))
      .execute();
    await db.schema
      .createIndex("reset_tokens_account")
      .on("reset_tokens")
      .column("account_id")
      .execute();

    await db.schema
      .createTable("address_changes")
      .addColumn("token_hash", "blob", (c) => c.primaryKey())
      .addColumn("account_id", "text", (c) =>
        c.notNull().references("accounts.id").onDelete("cascade"),
      )
      .addColumn("new_address", "text", (c) => c.notNull())
      .addColumn("created_at", "integer", (c) => c.notNull())
      .addColumn("expires_at", "integer", (c) => c.notNull())
      .addColumn("used_at", "integer")
      .execute();
    await db.schema
      .createIndex("address_changes_account")
      .on("address_changes")
      .column("account_id")
      .execute();

    await db.schema
      .alterTable("accounts")
      .addColumn("totp_last_step", "integer")
      .execute();
    await db.schema
      .alterTable("accounts")
      .addColumn("recovery_sign_in_open", "integer", (c) =>
        c.notNull().defaultTo(0),
      )
      .execute();
  },
};
