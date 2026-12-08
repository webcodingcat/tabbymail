import { createHash, randomBytes } from "node:crypto";
import type {
  CompleteResetRequest,
  PasswordResetInfo,
  ResetRecoveryKeyResponse,
} from "@tabbymail/core/api-types";
import { sql, type Kysely } from "kysely";
import { hashAuthKey } from "./auth-hash.js";
import type { AccountRow, DatabaseSchema } from "./db.js";
import type { EventHub } from "./events.js";
import { MailError } from "./mail.js";
import { resetLinkMail } from "./mail-texts.js";
import type { Notifier } from "./notifications.js";
import type { SecondFactor } from "./second-factor.js";
import type { SessionStore } from "./sessions.js";
import { proofMatches } from "./sign-in.js";
import { AccountError, type Clock, type Mailer } from "./types.js";

/** A reset link is valid for 1 hour. */
export const RESET_VALID_MS = 60 * 60_000;
/** At most this many reset links per account within RESET_VALID_MS. */
const MAX_LINKS_PER_HOUR = 3;
/** Wrong codes or proofs after which a link stops working. */
const MAX_FAILED_ATTEMPTS = 5;

/** Password reset through a mailed link (no session). */
export interface PasswordResets {
  /** Mails a new link to an active account; silently does nothing otherwise. */
  request(username: string): Promise<void>;
  get(token: string): Promise<PasswordResetInfo>;
  /** The account key under the recovery code, for the right proof of the code. */
  recoveryKey(
    token: string,
    recoveryProof: string,
  ): Promise<ResetRecoveryKeyResponse>;
  /** Stores the new keys; mode empty also discards the synced data and pauses the devices. */
  complete(token: string, request: CompleteResetRequest): Promise<void>;
}

function hashToken(token: string): Uint8Array {
  return createHash("sha256").update(token, "utf8").digest();
}

function bytes(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

const invalidLink = () =>
  new AccountError(404, "invalid_reset_link", "The reset link is not valid");

const invalidCredentials = () =>
  new AccountError(401, "invalid_credentials", "Wrong recovery code or code");

export function createPasswordResets(deps: {
  db: Kysely<DatabaseSchema>;
  mailer: Mailer | null;
  baseUrl: URL;
  clock: Clock;
  sessions: SessionStore;
  secondFactor: SecondFactor;
  notifier: Notifier;
  events: EventHub;
  /** Logs the code of a reset mail that could not be handed over. */
  log: (code: string) => void;
}): PasswordResets {
  const { db, clock } = deps;

  // The token's hash and its active account, if the link still works.
  async function open(
    token: string,
  ): Promise<{ tokenHash: Uint8Array; account: AccountRow }> {
    const tokenHash = hashToken(token);
    const row = await db
      .selectFrom("reset_tokens")
      .selectAll()
      .where("token_hash", "=", tokenHash)
      .executeTakeFirst();
    if (
      !row ||
      row.used_at !== null ||
      row.failed_attempts >= MAX_FAILED_ATTEMPTS ||
      clock.now() > row.expires_at
    ) {
      throw invalidLink();
    }
    const account = await db
      .selectFrom("accounts")
      .selectAll()
      .where("id", "=", row.account_id)
      .where("state", "=", "active")
      .executeTakeFirst();
    if (!account) throw invalidLink();
    return { tokenHash, account };
  }

  /**
   * Counts an attempt before a proof or code is checked, in one statement
   * with the checks of the link, so parallel requests cannot pass the
   * limit; 404 when the link no longer works. A right answer gives the
   * attempt back with `release`.
   */
  async function reserve(tokenHash: Uint8Array): Promise<void> {
    const reserved = await db
      .updateTable("reset_tokens")
      .set({ failed_attempts: sql<number>`failed_attempts + 1` })
      .where("token_hash", "=", tokenHash)
      .where("used_at", "is", null)
      .where("failed_attempts", "<", MAX_FAILED_ATTEMPTS)
      .where("expires_at", ">=", clock.now())
      .executeTakeFirst();
    if (reserved.numUpdatedRows !== 1n) throw invalidLink();
  }

  async function release(tokenHash: Uint8Array): Promise<void> {
    await db
      .updateTable("reset_tokens")
      .set({ failed_attempts: sql<number>`failed_attempts - 1` })
      .where("token_hash", "=", tokenHash)
      .execute();
  }

  return {
    async request(username) {
      const { mailer } = deps;
      const account = await db
        .selectFrom("accounts")
        .select(["id", "username", "contact_address", "language"])
        .where(sql<string>`lower(username)`, "=", username.toLowerCase())
        .where("state", "=", "active")
        .executeTakeFirst();
      if (!account || !mailer) return;
      const token = randomBytes(32).toString("base64url");
      const now = clock.now();
      const issued = await db.transaction().execute(async (trx) => {
        const recent = await trx
          .selectFrom("reset_tokens")
          .select((eb) => eb.fn.countAll<number>().as("count"))
          .where("account_id", "=", account.id)
          .where("created_at", ">", now - RESET_VALID_MS)
          .executeTakeFirstOrThrow();
        if (Number(recent.count) >= MAX_LINKS_PER_HOUR) return false;
        // Only the latest link works.
        await trx
          .updateTable("reset_tokens")
          .set({ used_at: now })
          .where("account_id", "=", account.id)
          .where("used_at", "is", null)
          .execute();
        await trx
          .insertInto("reset_tokens")
          .values({
            token_hash: hashToken(token),
            account_id: account.id,
            created_at: now,
            expires_at: now + RESET_VALID_MS,
          })
          .execute();
        return true;
      });
      if (!issued) return;
      const base = deps.baseUrl.href.endsWith("/")
        ? deps.baseUrl.href
        : `${deps.baseUrl.href}/`;
      try {
        await mailer.send({
          to: account.contact_address,
          ...resetLinkMail(
            account.language,
            account.username,
            `${base}reset/${token}`,
          ),
        });
      } catch (error) {
        deps.log(error instanceof MailError ? error.code : "EUNKNOWN");
      }
    },

    async get(token) {
      const { account } = await open(token);
      return {
        username: account.username,
        secondFactorRequired: account.totp_enabled === 1,
      };
    },

    async recoveryKey(token, recoveryProof) {
      const { tokenHash, account } = await open(token);
      await reserve(tokenHash);
      if (
        !proofMatches(account, recoveryProof) ||
        !account.wrapped_account_key_recovery
      ) {
        throw invalidCredentials();
      }
      await release(tokenHash);
      return {
        wrappedAccountKeyRecovery: Buffer.from(
          account.wrapped_account_key_recovery,
        ).toString("base64url"),
      };
    },

    async complete(token, request) {
      const { tokenHash, account } = await open(token);
      const factorOn = account.totp_enabled === 1;
      const empty = request.mode === "empty";
      if (empty) {
        if (!request.sharingPublicKey || !request.wrappedSharingPrivateKey) {
          throw new AccountError(
            400,
            "validation_error",
            "A reset in mode empty needs a new sharing key pair",
          );
        }
        if (factorOn) {
          if (request.totp === undefined) {
            throw new AccountError(
              401,
              "second_factor_required",
              "The code of the second factor is needed",
            );
          }
          await reserve(tokenHash);
          if (!(await deps.secondFactor.check(account.id, request.totp))) {
            throw invalidCredentials();
          }
          await release(tokenHash);
        }
      } else {
        await reserve(tokenHash);
        if (
          request.recoveryProof === undefined ||
          !proofMatches(account, request.recoveryProof)
        ) {
          throw invalidCredentials();
        }
        await release(tokenHash);
      }

      const authHash = await hashAuthKey(bytes(request.authKey));
      const now = clock.now();
      await db.transaction().execute(async (trx) => {
        const used = await trx
          .updateTable("reset_tokens")
          .set({ used_at: now })
          .where("token_hash", "=", tokenHash)
          .where("used_at", "is", null)
          .executeTakeFirst();
        if (used.numUpdatedRows !== 1n) throw invalidLink();
        await trx
          .updateTable("accounts")
          .set({
            kdf_memory_kib: request.kdf.memoryKiB,
            kdf_passes: request.kdf.passes,
            kdf_parallelism: request.kdf.parallelism,
            kdf_salt: bytes(request.kdf.salt),
            auth_hash: authHash,
            wrapped_account_key: bytes(request.wrappedAccountKey),
            wrapped_account_key_recovery: bytes(
              request.wrappedAccountKeyRecovery,
            ),
            recovery_proof_hash: createHash("sha256")
              .update(bytes(request.newRecoveryProof))
              .digest(),
            offline_public_key: bytes(request.offlinePublicKey),
            recovery_sign_in_open: 0,
          })
          .where("id", "=", account.id)
          .execute();
        if (!empty) {
          // The recovery code replaces the second factor: a new one has to
          // be connected after the next sign-in.
          if (factorOn) {
            await trx
              .updateTable("accounts")
              .set({
                totp_secret: null,
                totp_enabled: 0,
                totp_last_step: null,
                second_factor_setup_required: 1,
              })
              .where("id", "=", account.id)
              .execute();
          }
          return;
        }
        await trx
          .updateTable("accounts")
          .set({
            key_generation: account.key_generation + 1,
            sharing_public_key: bytes(request.sharingPublicKey ?? ""),
            wrapped_sharing_private_key: bytes(
              request.wrappedSharingPrivateKey ?? "",
            ),
            seed_open: 1,
          })
          .where("id", "=", account.id)
          .execute();
        await trx
          .deleteFrom("items")
          .where("account_id", "=", account.id)
          .execute();
        await trx
          .updateTable("devices")
          .set({ state: "paused" })
          .where("account_id", "=", account.id)
          .where("state", "=", "active")
          .execute();
      });

      await deps.sessions.endAll(account.id);
      if (empty) deps.events.devicesPaused(account.id);
      await deps.notifier.notify(
        account.id,
        empty ? "resetWithoutCode" : "resetWithCode",
      );
    },
  };
}
