import { DEFAULT_KDF } from "@tabbymail/core";
import type {
  KdfWire,
  LoginRequest,
  PreloginRequest,
  PreloginResponse,
  SessionResponse,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import { sql, type Kysely } from "kysely";
import { dummyVerify, fakeSalt, verifyAuthKey } from "../auth-hash.js";
import type { DatabaseSchema } from "../db.js";
import type { SignInLimits } from "../rate-limit.js";
import {
  SESSION_COOKIE,
  requireSession,
  type SessionStore,
} from "../sessions.js";
import { AccountError } from "../types.js";

export interface AuthRouteDeps {
  db: Kysely<DatabaseSchema>;
  sessions: SessionStore;
  limits: SignInLimits;
  secretKey: Uint8Array;
  /** Secure cookie, when the base URL is https. */
  secureCookie: boolean;
}

const usernameSchema = { type: "string", minLength: 1, maxLength: 64 };

const preloginSchema = {
  body: {
    type: "object",
    required: ["username"],
    additionalProperties: false,
    properties: { username: usernameSchema },
  },
};

const loginSchema = {
  body: {
    type: "object",
    required: ["username", "authKey"],
    additionalProperties: false,
    properties: {
      username: usernameSchema,
      authKey: { type: "string", pattern: "^[A-Za-z0-9_-]{1,128}$" },
    },
  },
};

function b64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

/** The account of a user name, compared case-insensitively. */
function findAccount(db: Kysely<DatabaseSchema>, username: string) {
  return db
    .selectFrom("accounts")
    .selectAll()
    .where(sql<string>`lower(username)`, "=", username.toLowerCase())
    .where("state", "in", ["active", "deactivated"])
    .executeTakeFirst();
}

const invalidCredentials = () =>
  new AccountError(401, "invalid_credentials", "Wrong user name or password");

export function authRoutes(deps: AuthRouteDeps) {
  const { db, sessions, limits, secretKey, secureCookie } = deps;
  return async (app: FastifyInstance): Promise<void> => {
    app.post<{ Body: PreloginRequest }>(
      "/auth/prelogin",
      { schema: preloginSchema },
      async (request): Promise<PreloginResponse> => {
        const { username } = request.body;
        const account = await findAccount(db, username);
        let kdf: KdfWire;
        if (
          account?.kdf_salt &&
          account.kdf_memory_kib !== null &&
          account.kdf_passes !== null &&
          account.kdf_parallelism !== null
        ) {
          kdf = {
            algorithm: "argon2id",
            memoryKiB: account.kdf_memory_kib,
            passes: account.kdf_passes,
            parallelism: account.kdf_parallelism,
            salt: b64url(account.kdf_salt),
          };
        } else {
          kdf = {
            algorithm: "argon2id",
            memoryKiB: DEFAULT_KDF.memoryKiB,
            passes: DEFAULT_KDF.passes,
            parallelism: DEFAULT_KDF.parallelism,
            salt: b64url(fakeSalt(secretKey, username)),
          };
        }
        return { kdf };
      },
    );

    app.post<{ Body: LoginRequest }>(
      "/auth/login",
      { schema: loginSchema },
      async (request, reply): Promise<SessionResponse> => {
        const { username } = request.body;
        if (limits.refuse(username, request.ip)) {
          throw new AccountError(
            429,
            "too_many_attempts",
            "Too many attempts, try again later",
          );
        }
        const authKey = Buffer.from(request.body.authKey, "base64url");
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
        const session = await sessions.create(account.id);
        reply.setCookie(SESSION_COOKIE, session.token, {
          httpOnly: true,
          sameSite: "strict",
          secure: secureCookie,
          path: "/",
        });
        return { csrfToken: session.csrfToken };
      },
    );

    app.post(
      "/auth/logout",
      { preHandler: requireSession(sessions) },
      async (request, reply) => {
        if (request.session) await sessions.end(request.session.token);
        reply.clearCookie(SESSION_COOKIE, { path: "/" });
        return reply.code(204).send();
      },
    );
  };
}
