import { createHash, randomBytes, randomUUID } from "node:crypto";
import type {
  AcceptInvitationRequest,
  InvitationInfo,
  Language,
} from "@tabbymail/core/api-types";
import { sql, type Kysely } from "kysely";
import { hashAuthKey } from "./auth-hash.js";
import type { DatabaseSchema } from "./db.js";
import { invitationMail } from "./mail-texts.js";
import { AccountError, type Clock, type Mailer } from "./types.js";

/** An invitation link is valid for 7 days. */
export const INVITATION_VALID_MS = 7 * 24 * 60 * 60_000;

export interface Invitations {
  invite(input: {
    username: string;
    contactAddress: string;
    language: Language;
    isAdmin: boolean;
  }): Promise<{ accountId: string; link: string; mailSent: boolean }>;
  get(token: string): Promise<InvitationInfo>;
  accept(token: string, body: AcceptInvitationRequest): Promise<void>;
}

function hashToken(token: string): Uint8Array {
  return createHash("sha256").update(token, "utf8").digest();
}

function bytes(value: string): Uint8Array {
  return Buffer.from(value, "base64url");
}

// User names: 1-64 lower-case letters, digits, dot, dash, underscore.
const USERNAME = /^[a-z0-9._-]{1,64}$/;
// Contact addresses only need the form name@domain.
const ADDRESS = /^[^\s@]+@[^\s@]+$/;
const ADDRESS_MAX = 254;

/** True for a contact address of the form name@domain (already trimmed). */
export function isContactAddress(address: string): boolean {
  return address.length <= ADDRESS_MAX && ADDRESS.test(address);
}

const invalidInvitation = () =>
  new AccountError(
    404,
    "invalid_invitation",
    "The invitation is no longer valid",
  );

export function createInvitations(deps: {
  db: Kysely<DatabaseSchema>;
  mailer?: Mailer | null;
  baseUrl: URL;
  clock: Clock;
}): Invitations {
  const { db, baseUrl, clock } = deps;

  // The account and its open invitation of a token, if still valid.
  async function open(token: string) {
    const row = await db
      .selectFrom("invitations")
      .innerJoin("accounts", "accounts.id", "invitations.account_id")
      .select([
        "invitations.token_hash",
        "invitations.account_id",
        "invitations.expires_at",
        "invitations.used_at",
        "accounts.username",
        "accounts.state",
      ])
      .where("invitations.token_hash", "=", hashToken(token))
      .executeTakeFirst();
    if (
      !row ||
      row.used_at !== null ||
      row.state !== "invited" ||
      clock.now() > row.expires_at
    ) {
      throw invalidInvitation();
    }
    return row;
  }

  return {
    async invite(input) {
      const username = input.username.toLowerCase();
      if (!USERNAME.test(username)) {
        throw new AccountError(
          400,
          "invalid_username",
          "User names have 1 to 64 lower-case letters, digits, dots, dashes or underscores",
        );
      }
      const contactAddress = input.contactAddress.trim();
      if (!isContactAddress(contactAddress)) {
        throw new AccountError(
          400,
          "invalid_address",
          "The contact address must have the form name@domain",
        );
      }
      const token = randomBytes(32).toString("base64url");
      const now = clock.now();
      const accountId = await db.transaction().execute(async (trx) => {
        const existing = await trx
          .selectFrom("accounts")
          .select(["id", "state"])
          .where(sql<string>`lower(username)`, "=", username)
          .executeTakeFirst();
        let id: string;
        if (existing === undefined) {
          id = randomUUID();
          await trx
            .insertInto("accounts")
            .values({
              id,
              username,
              contact_address: contactAddress,
              language: input.language,
              state: "invited",
              is_admin: input.isAdmin ? 1 : 0,
              created_at: now,
            })
            .execute();
        } else if (existing.state === "invited") {
          // Re-inviting issues a new link and voids the old one.
          id = existing.id;
          await trx
            .updateTable("accounts")
            .set({
              contact_address: contactAddress,
              language: input.language,
              is_admin: input.isAdmin ? 1 : 0,
            })
            .where("id", "=", id)
            .execute();
          await trx
            .deleteFrom("invitations")
            .where("account_id", "=", id)
            .execute();
        } else {
          throw new AccountError(
            409,
            "username_taken",
            "An account with this user name exists",
          );
        }
        await trx
          .insertInto("invitations")
          .values({
            token_hash: hashToken(token),
            account_id: id,
            created_at: now,
            expires_at: now + INVITATION_VALID_MS,
          })
          .execute();
        return id;
      });
      const base = baseUrl.href.endsWith("/")
        ? baseUrl.href
        : `${baseUrl.href}/`;
      const link = `${base}invite/${token}`;
      let mailSent = false;
      if (deps.mailer) {
        try {
          await deps.mailer.send({
            to: contactAddress,
            ...invitationMail(input.language, username, link),
          });
          mailSent = true;
        } catch {
          // The invitation stands; the caller shows the link to pass on.
          mailSent = false;
        }
      }
      return { accountId, link, mailSent };
    },

    async get(token) {
      const row = await open(token);
      return {
        username: row.username,
        expiresAt: new Date(row.expires_at).toISOString(),
      };
    },

    async accept(token, body) {
      const row = await open(token);
      const authHash = await hashAuthKey(bytes(body.authKey));
      await db.transaction().execute(async (trx) => {
        const used = await trx
          .updateTable("invitations")
          .set({ used_at: clock.now() })
          .where("token_hash", "=", row.token_hash)
          .where("used_at", "is", null)
          .executeTakeFirst();
        if (used.numUpdatedRows !== 1n) throw invalidInvitation();
        await trx
          .updateTable("accounts")
          .set({
            state: "active",
            language: body.language,
            kdf_memory_kib: body.kdf.memoryKiB,
            kdf_passes: body.kdf.passes,
            kdf_parallelism: body.kdf.parallelism,
            kdf_salt: bytes(body.kdf.salt),
            auth_hash: authHash,
            wrapped_account_key: bytes(body.wrappedAccountKey),
            wrapped_account_key_recovery: bytes(body.wrappedAccountKeyRecovery),
            recovery_proof_hash: createHash("sha256")
              .update(bytes(body.recoveryProof))
              .digest(),
            offline_public_key: bytes(body.offlinePublicKey),
            sharing_public_key: bytes(body.sharingPublicKey),
            wrapped_sharing_private_key: bytes(body.wrappedSharingPrivateKey),
          })
          .where("id", "=", row.account_id)
          .execute();
      });
    },
  };
}
