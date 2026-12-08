import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { Kysely } from "kysely";
import { Secret, TOTP } from "otpauth";
import type { DatabaseSchema } from "./db.js";
import { AccountError, type Clock } from "./types.js";

/** The second factor of the web sign-in and the device registration (TOTP). */
export interface SecondFactor {
  /**
   * New unconfirmed secret (replaces an unconfirmed one); 409
   * second_factor_active while on. Answers the shape of `TotpStartResponse`.
   */
  start(accountId: string): Promise<{ secret: string; uri: string }>;
  /** Switches on if the code fits the unconfirmed secret; clears setup required and recovery sign-in open. */
  confirm(accountId: string, code: string): Promise<boolean>;
  /** Checks a code of the enabled factor and stores its step in the same transaction (each code once). */
  check(accountId: string, code: string): Promise<boolean>;
  /** Drops the secret; `setupRequired` marks that a new one has to be connected. */
  drop(accountId: string, options: { setupRequired: boolean }): Promise<void>;
}

const ISSUER = "Tabbymail";
const SECRET_BYTES = 20;
// Accepts the step before and after the current one.
const WINDOW = 1;

const SEAL_VERSION = 0x01;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

/** AES-256-GCM: 0x01 | nonce (12) | ciphertext | tag (16). */
export function sealSecret(secret: Uint8Array, key: Uint8Array): Uint8Array {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
  return Buffer.concat([
    Buffer.of(SEAL_VERSION),
    nonce,
    ciphertext,
    cipher.getAuthTag(),
  ]);
}

/** Opens a sealed secret; throws for another key, a changed value or an unknown version. */
export function openSecret(sealed: Uint8Array, key: Uint8Array): Uint8Array {
  if (
    sealed.length < 1 + NONCE_BYTES + TAG_BYTES ||
    sealed[0] !== SEAL_VERSION
  ) {
    throw new Error("Unknown format of a sealed secret");
  }
  const data = Buffer.from(sealed);
  const nonce = data.subarray(1, 1 + NONCE_BYTES);
  const ciphertext = data.subarray(1 + NONCE_BYTES, data.length - TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAuthTag(data.subarray(data.length - TAG_BYTES));
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function createSecondFactor(deps: {
  db: Kysely<DatabaseSchema>;
  secretKey: Uint8Array;
  clock: Clock;
  host: string;
}): SecondFactor {
  const { db, secretKey, clock, host } = deps;

  function totpOf(username: string, secret: Secret): TOTP {
    return new TOTP({
      issuer: ISSUER,
      label: `${username} (${host})`,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret,
    });
  }

  // Checks a code against the stored secret after the last accepted step
  // and stores the new step in the same transaction, so a code works once.
  async function accept(
    accountId: string,
    code: string,
    enabled: boolean,
  ): Promise<boolean> {
    return db.transaction().execute(async (trx) => {
      const row = await trx
        .selectFrom("accounts")
        .select(["username", "totp_secret", "totp_enabled", "totp_last_step"])
        .where("id", "=", accountId)
        .executeTakeFirst();
      if (!row?.totp_secret || (row.totp_enabled === 1) !== enabled) {
        return false;
      }
      // A copy of exact length: the opened bytes may sit in a shared pool.
      const bytes = Uint8Array.from(openSecret(row.totp_secret, secretKey));
      const secret = new Secret({ buffer: bytes.buffer });
      const totp = totpOf(row.username, secret);
      const timestamp = clock.now();
      const delta = totp.validate({
        token: code,
        timestamp,
        window: WINDOW,
        afterCounter: row.totp_last_step,
      });
      if (delta === null) return false;
      const step = totp.counter({ timestamp }) + delta;
      await trx
        .updateTable("accounts")
        .set(
          enabled
            ? { totp_last_step: step }
            : {
                totp_last_step: step,
                totp_enabled: 1,
                second_factor_setup_required: 0,
                recovery_sign_in_open: 0,
              },
        )
        .where("id", "=", accountId)
        .execute();
      return true;
    });
  }

  return {
    async start(accountId) {
      return db.transaction().execute(async (trx) => {
        const row = await trx
          .selectFrom("accounts")
          .select(["username", "totp_enabled"])
          .where("id", "=", accountId)
          .executeTakeFirstOrThrow();
        if (row.totp_enabled === 1) {
          throw new AccountError(
            409,
            "second_factor_active",
            "The second factor is already on",
          );
        }
        const secret = new Secret({ size: SECRET_BYTES });
        await trx
          .updateTable("accounts")
          .set({
            totp_secret: sealSecret(secret.bytes, secretKey),
            totp_last_step: null,
          })
          .where("id", "=", accountId)
          .execute();
        return {
          secret: secret.base32,
          uri: totpOf(row.username, secret).toString(),
        };
      });
    },

    confirm: (accountId, code) => accept(accountId, code, false),

    check: (accountId, code) => accept(accountId, code, true),

    async drop(accountId, options) {
      await db
        .updateTable("accounts")
        .set({
          totp_secret: null,
          totp_enabled: 0,
          totp_last_step: null,
          second_factor_setup_required: options.setupRequired ? 1 : 0,
        })
        .where("id", "=", accountId)
        .execute();
    },
  };
}
