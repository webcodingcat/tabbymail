import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { RequiredStep } from "@tabbymail/core/api-types";
import type { FastifyRequest } from "fastify";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "./db.js";
import { AccountError, type Clock } from "./types.js";

export const SESSION_COOKIE = "tabbymail_session";
export const CSRF_HEADER = "x-csrf-token";
/** A web session ends after 30 minutes without a request. */
export const SESSION_IDLE_MS = 30 * 60_000;

export interface ActiveSession {
  accountId: string;
  csrfToken: string;
  /** The cookie value, to end this session. */
  token: string;
  /** The session was opened with the recovery code and has not stored a new one. */
  withRecoveryCode: boolean;
  /** What the session has to do before anything else, in this order. */
  requiredSteps: RequiredStep[];
}

declare module "fastify" {
  interface FastifyRequest {
    /** Set by `requireSession` for a valid web session. */
    session: ActiveSession | null;
  }
}

/** Web sessions; tokens are stored only as SHA-256. */
export interface SessionStore {
  create(
    accountId: string,
    options?: { withRecoveryCode?: boolean },
  ): Promise<ActiveSession>;
  /** The session of a token, unless unknown or idle too long; touches it. */
  resolve(token: string): Promise<ActiveSession | undefined>;
  end(token: string): Promise<void>;
  endAll(accountId: string): Promise<void>;
  /** Ends every session of the account except `keepToken`. */
  endOthers(accountId: string, keepToken: string): Promise<void>;
  /** The session stored a new recovery code: its step `recoveryCode` is done. */
  clearRecoveryCode(token: string): Promise<void>;
}

function hashToken(token: string): Uint8Array {
  return createHash("sha256").update(token, "utf8").digest();
}

export function createSessionStore(deps: {
  db: Kysely<DatabaseSchema>;
  clock: Clock;
}): SessionStore {
  const { db, clock } = deps;
  return {
    async create(accountId, options = {}) {
      const withRecoveryCode = options.withRecoveryCode ?? false;
      const token = randomBytes(32).toString("base64url");
      const csrfToken = randomBytes(32).toString("base64url");
      const now = clock.now();
      await db
        .insertInto("sessions")
        .values({
          token_hash: hashToken(token),
          account_id: accountId,
          csrf_token: csrfToken,
          created_at: now,
          last_activity: now,
          with_recovery_code: withRecoveryCode ? 1 : 0,
        })
        .execute();
      const setup = await db
        .selectFrom("accounts")
        .select("second_factor_setup_required")
        .where("id", "=", accountId)
        .executeTakeFirst();
      return {
        accountId,
        csrfToken,
        token,
        withRecoveryCode,
        requiredSteps: requiredSteps(
          withRecoveryCode,
          setup?.second_factor_setup_required === 1,
        ),
      };
    },
    async resolve(token) {
      const tokenHash = hashToken(token);
      const row = await db
        .selectFrom("sessions")
        .innerJoin("accounts", "accounts.id", "sessions.account_id")
        .select([
          "sessions.account_id",
          "sessions.csrf_token",
          "sessions.last_activity",
          "sessions.with_recovery_code",
          "accounts.second_factor_setup_required",
        ])
        .where("sessions.token_hash", "=", tokenHash)
        .executeTakeFirst();
      if (!row) return undefined;
      const now = clock.now();
      if (now - row.last_activity >= SESSION_IDLE_MS) {
        await db
          .deleteFrom("sessions")
          .where("token_hash", "=", tokenHash)
          .execute();
        return undefined;
      }
      await db
        .updateTable("sessions")
        .set({ last_activity: now })
        .where("token_hash", "=", tokenHash)
        .execute();
      const withRecoveryCode = row.with_recovery_code === 1;
      return {
        accountId: row.account_id,
        csrfToken: row.csrf_token,
        token,
        withRecoveryCode,
        requiredSteps: requiredSteps(
          withRecoveryCode,
          row.second_factor_setup_required === 1,
        ),
      };
    },
    async end(token) {
      await db
        .deleteFrom("sessions")
        .where("token_hash", "=", hashToken(token))
        .execute();
    },
    async endAll(accountId) {
      await db
        .deleteFrom("sessions")
        .where("account_id", "=", accountId)
        .execute();
    },
    async endOthers(accountId, keepToken) {
      await db
        .deleteFrom("sessions")
        .where("account_id", "=", accountId)
        .where("token_hash", "!=", hashToken(keepToken))
        .execute();
    },
    async clearRecoveryCode(token) {
      await db
        .updateTable("sessions")
        .set({ with_recovery_code: 0 })
        .where("token_hash", "=", hashToken(token))
        .execute();
    },
  };
}

function requiredSteps(
  withRecoveryCode: boolean,
  setupRequired: boolean,
): RequiredStep[] {
  const steps: RequiredStep[] = [];
  if (withRecoveryCode) steps.push("recoveryCode");
  if (setupRequired) steps.push("secondFactor");
  return steps;
}

function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * A preHandler hook: the request needs a valid session cookie, and a
 * request other than GET/HEAD also the session's CSRF token. A session
 * with required steps is refused with 403 `second_factor_setup_required`
 * unless `duringSetup` lets it through.
 */
export function requireSession(
  sessions: SessionStore,
  options: { duringSetup?: boolean } = {},
) {
  return async (request: FastifyRequest): Promise<void> => {
    const token = request.cookies[SESSION_COOKIE];
    const session = token ? await sessions.resolve(token) : undefined;
    if (!session) {
      throw new AccountError(401, "not_signed_in", "Not signed in");
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      const header = request.headers[CSRF_HEADER];
      if (typeof header !== "string" || !sameToken(header, session.csrfToken)) {
        throw new AccountError(
          403,
          "csrf_failed",
          "CSRF token missing or wrong",
        );
      }
    }
    if (session.requiredSteps.length > 0 && options.duringSetup !== true) {
      throw new AccountError(
        403,
        "second_factor_setup_required",
        "Store a new recovery code and connect a second factor first",
      );
    }
    request.session = session;
  };
}

/** A preHandler hook: `requireSession`, and the account is an administrator. */
export function requireAdmin(
  sessions: SessionStore,
  db: Kysely<DatabaseSchema>,
) {
  const signedIn = requireSession(sessions);
  return async (request: FastifyRequest): Promise<void> => {
    await signedIn(request);
    const account = await db
      .selectFrom("accounts")
      .select("is_admin")
      .where("id", "=", request.session?.accountId ?? "")
      .where("state", "=", "active")
      .executeTakeFirst();
    if (account?.is_admin !== 1) {
      throw new AccountError(403, "forbidden", "Only for administrators");
    }
  };
}
