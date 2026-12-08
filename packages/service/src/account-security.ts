import { createHash } from "node:crypto";
import type {
  ChangePasswordRequest,
  SetRecoveryCodeRequest,
  TotpDisableRequest,
} from "@tabbymail/core/api-types";
import type { Kysely } from "kysely";
import { hashAuthKey, verifyAuthKey } from "./auth-hash.js";
import type { AccountRow, DatabaseSchema } from "./db.js";
import type { Notifier } from "./notifications.js";
import type { SignInLimits } from "./rate-limit.js";
import type { SecondFactor } from "./second-factor.js";
import type { ActiveSession, SessionStore } from "./sessions.js";
import { AccountError } from "./types.js";

/** Changes of the signed-in user's password, recovery code and second factor. */
export interface AccountSecurity {
  /** Stores the new keys after the old password (and code); ends the other web sessions. */
  changePassword(
    session: ActiveSession,
    address: string,
    request: ChangePasswordRequest,
  ): Promise<void>;
  /** Stores a new recovery code after the password (and code); the old one stops working. */
  setRecoveryCode(
    session: ActiveSession,
    address: string,
    request: SetRecoveryCodeRequest,
  ): Promise<void>;
  /** Switches the second factor off after the password and a code. */
  disableSecondFactor(
    session: ActiveSession,
    address: string,
    request: TotpDisableRequest,
  ): Promise<void>;
}

function bytes(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

export function createAccountSecurity(deps: {
  db: Kysely<DatabaseSchema>;
  sessions: SessionStore;
  limits: SignInLimits;
  secondFactor: SecondFactor;
  notifier: Notifier;
}): AccountSecurity {
  const { db, sessions, limits, secondFactor, notifier } = deps;

  /**
   * Checks the password and, while the second factor is on, its code, counted
   * against the sign-in limits like a sign-in. Throws 429
   * `too_many_attempts`, 401 `invalid_credentials` or 401
   * `second_factor_required`.
   */
  async function verify(
    accountId: string,
    address: string,
    authKey: string,
    totp: string | undefined,
  ): Promise<AccountRow> {
    const account = await db
      .selectFrom("accounts")
      .selectAll()
      .where("id", "=", accountId)
      .where("state", "=", "active")
      .executeTakeFirst();
    if (!account?.auth_hash) {
      throw new AccountError(401, "not_signed_in", "Not signed in");
    }
    if (limits.refuse(account.username, address)) {
      throw new AccountError(
        429,
        "too_many_attempts",
        "Too many attempts, try again later",
      );
    }
    if (!(await verifyAuthKey(account.auth_hash, bytes(authKey)))) {
      limits.failed(account.username);
      throw invalidCredentials();
    }
    if (account.totp_enabled !== 1) return account;
    if (totp === undefined) {
      throw new AccountError(
        401,
        "second_factor_required",
        "The code of the second factor is needed",
      );
    }
    if (!(await secondFactor.check(account.id, totp))) {
      limits.failed(account.username);
      throw invalidCredentials();
    }
    return account;
  }

  return {
    async changePassword(session, address, request) {
      await verify(session.accountId, address, request.authKey, request.totp);
      const authHash = await hashAuthKey(bytes(request.newAuthKey));
      await db
        .updateTable("accounts")
        .set({
          kdf_memory_kib: request.newKdf.memoryKiB,
          kdf_passes: request.newKdf.passes,
          kdf_parallelism: request.newKdf.parallelism,
          kdf_salt: bytes(request.newKdf.salt),
          auth_hash: authHash,
          wrapped_account_key: bytes(request.wrappedAccountKey),
          offline_public_key: bytes(request.offlinePublicKey),
        })
        .where("id", "=", session.accountId)
        .execute();
      await sessions.endOthers(session.accountId, session.token);
      await notifier.notify(session.accountId, "passwordChanged");
    },

    async setRecoveryCode(session, address, request) {
      await verify(session.accountId, address, request.authKey, request.totp);
      await db
        .updateTable("accounts")
        .set({
          wrapped_account_key_recovery: bytes(
            request.wrappedAccountKeyRecovery,
          ),
          recovery_proof_hash: createHash("sha256")
            .update(bytes(request.recoveryProof))
            .digest(),
        })
        .where("id", "=", session.accountId)
        .execute();
      await sessions.clearRecoveryCode(session.token);
    },

    async disableSecondFactor(session, address, request) {
      const account = await db
        .selectFrom("accounts")
        .select("totp_enabled")
        .where("id", "=", session.accountId)
        .executeTakeFirst();
      if (account?.totp_enabled !== 1) {
        throw new AccountError(
          409,
          "second_factor_off",
          "The second factor is not on",
        );
      }
      await verify(session.accountId, address, request.authKey, request.code);
      await secondFactor.drop(session.accountId, { setupRequired: false });
      await notifier.notify(session.accountId, "secondFactorOff");
    },
  };
}

const invalidCredentials = () =>
  new AccountError(401, "invalid_credentials", "Wrong password or code");
