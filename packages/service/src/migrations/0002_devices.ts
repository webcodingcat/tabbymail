import { sql, type Kysely } from "kysely";
import type { Migration } from "kysely/migration";

// Client kinds, registered devices and the synced entries of an account.
// Devices and entries go with their account.
export const migration0002: Migration = {
  async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .createTable("clients")
      .addColumn("id", "text", (c) => c.primaryKey())
      .addColumn("kind", "text", (c) => c.notNull().unique())
      .addColumn("name", "text", (c) => c.notNull())
      .addColumn("sign_in_method", "text", (c) => c.notNull())
      .execute();
    await sql`insert into clients (id, kind, name, sign_in_method)
      values ('desktop', 'desktop', 'Desktop app', 'password')`.execute(db);

    await db.schema
      .createTable("devices")
      .addColumn("id", "text", (c) => c.primaryKey())
      .addColumn("account_id", "text", (c) =>
        c.notNull().references("accounts.id").onDelete("cascade"),
      )
      .addColumn("client_id", "text", (c) =>
        c.notNull().references("clients.id"),
      )
      .addColumn("name", "text", (c) => c.notNull())
      .addColumn("credential_hash", "blob", (c) => c.notNull())
      .addColumn("device_key", "blob", (c) => c.notNull())
      .addColumn("state", "text", (c) =>
        c.notNull().check(sql`state in ('active', 'locked', 'paused')`),
      )
      .addColumn("first_sign_in", "integer", (c) => c.notNull())
      .addColumn("last_contact", "integer", (c) => c.notNull())
      .execute();
    await db.schema
      .createIndex("devices_account")
      .on("devices")
      .column("account_id")
      .execute();

    await db.schema
      .createTable("items")
      .addColumn("account_id", "text", (c) =>
        c.notNull().references("accounts.id").onDelete("cascade"),
      )
      .addColumn("collection", "text", (c) => c.notNull())
      .addColumn("item_id", "text", (c) => c.notNull())
      .addColumn("revision", "integer", (c) => c.notNull())
      .addColumn("deleted", "integer", (c) => c.notNull().defaultTo(0))
      .addColumn("envelope", "blob", (c) => c.notNull())
      .addColumn("key_generation", "integer", (c) => c.notNull())
      .addPrimaryKeyConstraint("items_key", [
        "account_id",
        "collection",
        "item_id",
      ])
      .execute();
    await db.schema
      .createIndex("items_account_revision")
      .on("items")
      .columns(["account_id", "revision"])
      .execute();
  },
};
