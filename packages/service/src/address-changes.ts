import { createHash, randomBytes } from "node:crypto";
import type { ConfirmContactAddressResponse } from "@tabbymail/core/api-types";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "./db.js";
import { isContactAddress } from "./invitations.js";
import { MailError } from "./mail.js";
import { addressConfirmationMail } from "./mail-texts.js";
import type { Notifier } from "./notifications.js";
import { AccountError, type Clock, type Mailer } from "./types.js";

/** A confirmation link for a new contact address is valid for 24 hours. */
export const ADDRESS_CHANGE_VALID_MS = 24 * 60 * 60_000;

/** Changing the contact address; the new one counts once its link was opened. */
export interface AddressChanges {
  /** Mails a confirmation link to the new address; replaces a waiting change. */
  request(accountId: string, address: string): Promise<void>;
  /** Sets the new address and notifies the old one; the link works once. */
  confirm(token: string): Promise<ConfirmContactAddressResponse>;
}

function hashToken(token: string): Uint8Array {
  return createHash("sha256").update(token, "utf8").digest();
}

const invalidLink = () =>
  new AccountError(
    404,
    "invalid_address_link",
    "The confirmation link is not valid",
  );

export function createAddressChanges(deps: {
  db: Kysely<DatabaseSchema>;
  mailer: Mailer | null;
  baseUrl: URL;
  clock: Clock;
  notifier: Notifier;
  /** Logs the code of a confirmation mail that could not be handed over. */
  log: (code: string) => void;
}): AddressChanges {
  const { db, clock } = deps;

  return {
    async request(accountId, address) {
      const newAddress = address.trim();
      if (!isContactAddress(newAddress)) {
        throw new AccountError(
          400,
          "invalid_address",
          "The contact address must have the form name@domain",
        );
      }
      const account = await db
        .selectFrom("accounts")
        .select(["username", "contact_address", "language"])
        .where("id", "=", accountId)
        .executeTakeFirstOrThrow();
      if (newAddress.toLowerCase() === account.contact_address.toLowerCase()) {
        throw new AccountError(
          400,
          "same_address",
          "This is already the contact address",
        );
      }
      const unavailable = () =>
        new AccountError(
          503,
          "mail_unavailable",
          "The confirmation mail could not be sent",
        );
      const { mailer } = deps;
      if (!mailer) throw unavailable();

      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashToken(token);
      const now = clock.now();
      await db.transaction().execute(async (trx) => {
        // Only the latest request can be confirmed.
        await trx
          .updateTable("address_changes")
          .set({ used_at: now })
          .where("account_id", "=", accountId)
          .where("used_at", "is", null)
          .execute();
        await trx
          .insertInto("address_changes")
          .values({
            token_hash: tokenHash,
            account_id: accountId,
            new_address: newAddress,
            created_at: now,
            expires_at: now + ADDRESS_CHANGE_VALID_MS,
          })
          .execute();
      });

      const base = deps.baseUrl.href.endsWith("/")
        ? deps.baseUrl.href
        : `${deps.baseUrl.href}/`;
      try {
        await mailer.send({
          to: newAddress,
          ...addressConfirmationMail(
            account.language,
            account.username,
            `${base}confirm-address/${token}`,
          ),
        });
      } catch (error) {
        // Nothing waits for a confirmation that was never delivered.
        await db
          .deleteFrom("address_changes")
          .where("token_hash", "=", tokenHash)
          .execute();
        deps.log(error instanceof MailError ? error.code : "EUNKNOWN");
        throw unavailable();
      }
    },

    async confirm(token) {
      const tokenHash = hashToken(token);
      const now = clock.now();
      const change = await db.transaction().execute(async (trx) => {
        // Marking the link used in one statement with its checks keeps
        // parallel confirmations from both passing.
        const used = await trx
          .updateTable("address_changes")
          .set({ used_at: now })
          .where("token_hash", "=", tokenHash)
          .where("used_at", "is", null)
          .where("expires_at", ">=", now)
          .executeTakeFirst();
        if (used.numUpdatedRows !== 1n) throw invalidLink();
        const row = await trx
          .selectFrom("address_changes")
          .innerJoin("accounts", "accounts.id", "address_changes.account_id")
          .select([
            "address_changes.account_id",
            "address_changes.new_address",
            "accounts.contact_address",
          ])
          .where("address_changes.token_hash", "=", tokenHash)
          .where("accounts.state", "=", "active")
          .executeTakeFirst();
        if (!row) throw invalidLink();
        await trx
          .updateTable("accounts")
          .set({ contact_address: row.new_address })
          .where("id", "=", row.account_id)
          .execute();
        return row;
      });

      await deps.notifier.notify(change.account_id, "contactAddressChanged", {
        to: change.contact_address,
        newAddress: change.new_address,
      });
      return { address: change.new_address };
    },
  };
}
