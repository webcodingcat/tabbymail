import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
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
}

declare module "fastify" {
  interface FastifyRequest {
    /** Set by `requireSession` for a valid web session. */
    session: ActiveSession | null;
  }
}

/** Web sessions; tokens are stored only as SHA-256. */
export interface SessionStore {
  create(accountId: string): Promise<ActiveSession>;
  /** The session of a token, unless unknown or idle too long; touches it. */
  resolve(token: string): Promise<ActiveSession | undefined>;
  end(token: string): Promise<void>;
  endAll(accountId: string): Promise<void>;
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
    async create(accountId) {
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
        })
        .execute();
      return { accountId, csrfToken, token };
    },
    async resolve(token) {
      const tokenHash = hashToken(token);
      const row = await db
        .selectFrom("sessions")
        .select(["account_id", "csrf_token", "last_activity"])
        .where("token_hash", "=", tokenHash)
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
      return { accountId: row.account_id, csrfToken: row.csrf_token, token };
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
  };
}

function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * A preHandler hook: the request needs a valid session cookie, and a
 * request other than GET/HEAD also the session's CSRF token.
 */
export function requireSession(sessions: SessionStore) {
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
