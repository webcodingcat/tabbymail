import type { KdfWire } from "@tabbymail/core/api-types";
import { sql, type Kysely } from "kysely";
import { dummyVerify, verifyAuthKey } from "./auth-hash.js";
import type { AccountRow, DatabaseSchema } from "./db.js";
import type { SignInLimits } from "./rate-limit.js";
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

/**
 * Checks a sign-in with user name and authKey (Base64url) from `address`,
 * counted against the sign-in limits; web login and device registration
 * share it. Returns the active account or throws 429
 * `too_many_attempts`, 401 `invalid_credentials` or 403
 * `account_deactivated`.
 */
export async function verifySignIn(
  deps: { db: Kysely<DatabaseSchema>; limits: SignInLimits },
  input: { username: string; authKey: string; address: string },
): Promise<AccountRow> {
  const { db, limits } = deps;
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
  return account;
}

const invalidCredentials = () =>
  new AccountError(401, "invalid_credentials", "Wrong user name or password");
