import type { AdminAccount } from "@tabbymail/core/api-types";
import { sql, type Kysely, type Transaction } from "kysely";
import type { DatabaseSchema } from "./db.js";
import type { EventHub } from "./events.js";
import type { SessionStore } from "./sessions.js";
import { AccountError } from "./types.js";

/**
 * Account administration, shared by the web routes and the server
 * commands. Only the web routes pass `protectLastAdmin: true` and
 * `events`; streams of a change by a command end at the next heartbeat.
 */
export interface Administration {
  list(): Promise<AdminAccount[]>;
  findByUsername(username: string): Promise<AdminAccount | undefined>;
  /** Ends the account's sessions and event streams. */
  deactivate(
    id: string,
    options?: { protectLastAdmin: boolean },
  ): Promise<void>;
  reactivate(id: string): Promise<void>;
  grantAdmin(id: string): Promise<void>;
  revokeAdmin(
    id: string,
    options?: { protectLastAdmin: boolean },
  ): Promise<void>;
  /** Deletes the account with all its rows and scrubs the database files. */
  remove(id: string, options?: { protectLastAdmin: boolean }): Promise<void>;
}

const notFound = () =>
  new AccountError(404, "not_found", "No account with this id");

type Db = Kysely<DatabaseSchema> | Transaction<DatabaseSchema>;

const COLUMNS = [
  "id",
  "username",
  "contact_address",
  "state",
  "is_admin",
] as const;

function toAdminAccount(row: {
  id: string;
  username: string;
  contact_address: string;
  state: AdminAccount["state"];
  is_admin: number;
}): AdminAccount {
  return {
    id: row.id,
    username: row.username,
    contactAddress: row.contact_address,
    state: row.state,
    isAdmin: row.is_admin === 1,
  };
}

async function existing(db: Db, id: string) {
  const row = await db
    .selectFrom("accounts")
    .select(["id", "state", "is_admin"])
    .where("id", "=", id)
    .executeTakeFirst();
  if (!row) throw notFound();
  return row;
}

// Refuses when the account is the only active administrator.
async function checkLastAdmin(db: Db, id: string): Promise<void> {
  const target = await existing(db, id);
  if (target.state !== "active" || target.is_admin !== 1) return;
  const others = await db
    .selectFrom("accounts")
    .select((eb) => eb.fn.countAll<number>().as("count"))
    .where("state", "=", "active")
    .where("is_admin", "=", 1)
    .where("id", "!=", id)
    .executeTakeFirstOrThrow();
  if (Number(others.count) === 0) {
    throw new AccountError(
      409,
      "last_administrator",
      "The only active administrator cannot be deactivated, deleted or lose the right",
    );
  }
}

export function createAdministration(deps: {
  db: Kysely<DatabaseSchema>;
  sessions: SessionStore;
  events?: Pick<EventHub, "endAccount">;
}): Administration {
  const { db, sessions, events } = deps;

  return {
    async list() {
      const rows = await db
        .selectFrom("accounts")
        .select([...COLUMNS])
        .orderBy("username")
        .execute();
      return rows.map(toAdminAccount);
    },

    async findByUsername(username) {
      const row = await db
        .selectFrom("accounts")
        .select([...COLUMNS])
        .where(sql<string>`lower(username)`, "=", username.toLowerCase())
        .executeTakeFirst();
      return row && toAdminAccount(row);
    },

    async deactivate(id, options) {
      await db.transaction().execute(async (trx) => {
        if (options?.protectLastAdmin) await checkLastAdmin(trx, id);
        else await existing(trx, id);
        await trx
          .updateTable("accounts")
          .set({ state: "deactivated" })
          .where("id", "=", id)
          .where("state", "=", "active")
          .execute();
      });
      await sessions.endAll(id);
      events?.endAccount(id);
    },

    async reactivate(id) {
      await existing(db, id);
      await db
        .updateTable("accounts")
        .set({ state: "active" })
        .where("id", "=", id)
        .where("state", "=", "deactivated")
        .execute();
    },

    async grantAdmin(id) {
      await existing(db, id);
      await db
        .updateTable("accounts")
        .set({ is_admin: 1 })
        .where("id", "=", id)
        .execute();
    },

    async revokeAdmin(id, options) {
      await db.transaction().execute(async (trx) => {
        if (options?.protectLastAdmin) await checkLastAdmin(trx, id);
        else await existing(trx, id);
        await trx
          .updateTable("accounts")
          .set({ is_admin: 0 })
          .where("id", "=", id)
          .execute();
      });
    },

    async remove(id, options) {
      // Invitations and sessions go with the account (ON DELETE CASCADE);
      // secure_delete overwrites the freed content.
      await db.transaction().execute(async (trx) => {
        if (options?.protectLastAdmin) await checkLastAdmin(trx, id);
        else await existing(trx, id);
        await trx.deleteFrom("accounts").where("id", "=", id).execute();
      });
      // Old copies of the pages remain in the WAL until it is checkpointed
      // and truncated.
      events?.endAccount(id);
      await sql`pragma wal_checkpoint(TRUNCATE)`.execute(db);
    },
  };
}
