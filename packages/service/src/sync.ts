import type {
  PushItem,
  SyncItem,
  SyncItemsResponse,
} from "@tabbymail/core/api-types";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "./db.js";
import { AccountError } from "./types.js";

/** The synced entries of an account, as the devices push and pull them. */
export interface Sync {
  /** The entries with a revision above `since`, ascending, and the current revision. */
  pull(accountId: string, since: number): Promise<SyncItemsResponse>;
  /**
   * Applies the entries in order, each with the next revision of the
   * account (the later arrival wins); returns the new revision.
   */
  push(accountId: string, items: PushItem[]): Promise<number>;
}

const staleKeyGeneration = (): AccountError =>
  new AccountError(
    409,
    "stale_key_generation",
    "An entry has another key generation than the account",
  );

export function createSync(deps: { db: Kysely<DatabaseSchema> }): Sync {
  const { db } = deps;

  return {
    async pull(accountId, since) {
      return db.transaction().execute(async (trx) => {
        const account = await trx
          .selectFrom("accounts")
          .select("sync_revision")
          .where("id", "=", accountId)
          .executeTakeFirstOrThrow();
        const rows = await trx
          .selectFrom("items")
          .selectAll()
          .where("account_id", "=", accountId)
          .where("revision", ">", since)
          .orderBy("revision", "asc")
          .execute();
        const items = rows.map((row): SyncItem => ({
          id: row.item_id,
          collection: row.collection,
          deleted: row.deleted === 1,
          keyGeneration: row.key_generation,
          envelope: Buffer.from(row.envelope).toString("base64url"),
          revision: row.revision,
        }));
        return { items, revision: account.sync_revision };
      });
    },

    async push(accountId, items) {
      return db.transaction().execute(async (trx) => {
        const account = await trx
          .selectFrom("accounts")
          .select(["sync_revision", "key_generation"])
          .where("id", "=", accountId)
          .executeTakeFirstOrThrow();
        if (
          items.some((item) => item.keyGeneration !== account.key_generation)
        ) {
          throw staleKeyGeneration();
        }
        let revision = account.sync_revision;
        for (const item of items) {
          revision += 1;
          const row = {
            revision,
            deleted: item.deleted ? 1 : 0,
            envelope: Buffer.from(item.envelope, "base64url"),
            key_generation: item.keyGeneration,
          };
          await trx
            .insertInto("items")
            .values({
              account_id: accountId,
              collection: item.collection,
              item_id: item.id,
              ...row,
            })
            .onConflict((conflict) =>
              conflict
                .columns(["account_id", "collection", "item_id"])
                .doUpdateSet(row),
            )
            .execute();
        }
        await trx
          .updateTable("accounts")
          .set({ sync_revision: revision })
          .where("id", "=", accountId)
          .execute();
        return revision;
      });
    },
  };
}
