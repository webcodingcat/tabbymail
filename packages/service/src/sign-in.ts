import { createHash, timingSafeEqual } from "node:crypto";
import type { KdfWire } from "@tabbymail/core/api-types";
import { sql, type Kysely } from "kysely";
import { dummyVerify, verifyAuthKey } from "./auth-hash.js";
import type { AccountRow, DatabaseSchema } from "./db.js";
import type { Notifier } from "./notifications.js";
import type { SignInLimits } from "./rate-limit.js";
import type { SecondFactor } from "./second-factor.js";
import { AccountError } from "./types.js";

/** The set-up account of a user name, compared case-insensitively. */
export function findAccount(db: Kysely<DatabaseSchema>, username: string) {
  return db
    .selectFrom("accounts")
    .selectAll()
    .where(sql<string>`lower(username)`, "=", username.toLowerCase())
    .where("state", "in", ["active", "deactivated"])
    .executeTakeFirst();
}

/** The KDF parameters of a set-up account, or undefined. */
export function kdfOf(account: AccountRow): KdfWire | undefined {
  if (
    !account.kdf_salt ||
    account.kdf_memory_kib === null ||
    account.kdf_passes === null ||
    account.kdf_parallelism === null
  ) {
    return undefined;
  }
  return {
    algorithm: "argon2id",
    memoryKiB: account.kdf_memory_kib,
    passes: account.kdf_passes,
    parallelism: account.kdf_parallelism,
    salt: Buffer.from(account.kdf_salt).toString("base64url"),
  };
}

/** JSON schema of a second-factor code in a request body: 6 digits. */
export const TOTP_CODE_SCHEMA = { type: "string", pattern: "^[0-9]{6}$" };

export interface SignInDeps {
  db: Kysely<DatabaseSchema>;
  limits: SignInLimits;
  secondFactor: SecondFactor;
  notifier: Notifier;
}

export interface SignInInput {
  username: string;
  authKey: string;
  address: string;
  /** The code of the second factor. */
  totp?: string | undefined;
  /** Instead of `totp`: the proof of the recovery code (Base64url). */
  recoveryProof?: string | undefined;
  /** Whether the recovery code may stand in for the second factor (web only). */
  allowRecovery: boolean;
}

export interface SignedIn {
  account: AccountRow;
  /** The sign-in used the recovery code instead of the second factor. */
  withRecoveryCode: boolean;
}

/**
 * Checks a sign-in with user name and authKey (Base64url) from `address`,
 * counted against the sign-in limits; web login and device registration
 * share it. After the password, the second factor's code is needed while
 * it is on, and the recovery proof while a recovery sign-in is open; a
 * right proof drops the second factor and opens a recovery sign-in.
 * Returns the active account or throws 429 `too_many_attempts`, 401
 * `invalid_credentials`, 403 `account_deactivated`, 401
 * `second_factor_required` or (devices) 403 `second_factor_setup_required`.
 */
export async function verifySignIn(
  deps: SignInDeps,
  input: SignInInput,
): Promise<SignedIn> {
  const { db, limits, secondFactor, notifier } = deps;
  const { username, address } = input;
  if (limits.refuse(username, address)) {
    throw new AccountError(
      429,
      "too_many_attempts",
      "Too many attempts, try again later",
    );
  }
  const authKey = Buffer.from(input.authKey, "base64url");
  const account = await findAccount(db, username);
  if (!account?.auth_hash) {
    await dummyVerify(authKey);
    limits.failed(username);
    throw invalidCredentials();
  }
  if (!(await verifyAuthKey(account.auth_hash, authKey))) {
    limits.failed(username);
    throw invalidCredentials();
  }
  if (account.state !== "active") {
    throw new AccountError(
      403,
      "account_deactivated",
      "The account is deactivated",
    );
  }
  if (!input.allowRecovery && account.second_factor_setup_required === 1) {
    throw new AccountError(
      403,
      "second_factor_setup_required",
      "A new second factor has to be connected first",
    );
  }

  const factorOn = account.totp_enabled === 1;
  const recoveryOpen = account.recovery_sign_in_open === 1;
  if (!factorOn && !recoveryOpen) {
    return { account, withRecoveryCode: false };
  }
  const proof = input.allowRecovery ? input.recoveryProof : undefined;
  if (proof !== undefined) {
    if (!proofMatches(account, proof)) {
      limits.failed(username);
      throw invalidCredentials();
    }
    if (factorOn) {
      await secondFactor.drop(account.id, { setupRequired: true });
    }
    await db
      .updateTable("accounts")
      .set({ recovery_sign_in_open: 1, second_factor_setup_required: 1 })
      .where("id", "=", account.id)
      .execute();
    await notifier.notify(account.id, "recoverySignIn");
    return { account, withRecoveryCode: true };
  }
  // While a recovery sign-in is open only the recovery code signs in.
  if (recoveryOpen || input.totp === undefined) {
    throw new AccountError(
      401,
      "second_factor_required",
      "The code of the second factor is needed",
    );
  }
  if (!(await secondFactor.check(account.id, input.totp))) {
    limits.failed(username);
    throw invalidCredentials();
  }
  return { account, withRecoveryCode: false };
}

/** Whether `proof` (Base64url) is the proof of the account's recovery code. */
export function proofMatches(account: AccountRow, proof: string): boolean {
  const stored = account.recovery_proof_hash;
  if (!stored) return false;
  const presented = createHash("sha256")
    .update(Buffer.from(proof, "base64url"))
    .digest();
  return (
    stored.length === presented.length && timingSafeEqual(stored, presented)
  );
}

const invalidCredentials = () =>
  new AccountError(401, "invalid_credentials", "Wrong user name or password");
