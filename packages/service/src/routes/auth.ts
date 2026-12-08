import { DEFAULT_KDF } from "@tabbymail/core";
import type {
  KdfWire,
  LoginRequest,
  PreloginRequest,
  PreloginResponse,
  SessionResponse,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { Kysely } from "kysely";
import { fakeSalt } from "../auth-hash.js";
import type { DatabaseSchema } from "../db.js";
import type { SignInLimits } from "../rate-limit.js";
import {
  SESSION_COOKIE,
  requireSession,
  type SessionStore,
} from "../sessions.js";
import { findAccount, kdfOf, verifySignIn } from "../sign-in.js";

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

export function authRoutes(deps: AuthRouteDeps) {
  const { db, sessions, limits, secretKey, secureCookie } = deps;
  return async (app: FastifyInstance): Promise<void> => {
    app.post<{ Body: PreloginRequest }>(
      "/auth/prelogin",
      { schema: preloginSchema },
      async (request): Promise<PreloginResponse> => {
        const { username } = request.body;
        const account = await findAccount(db, username);
        const kdf: KdfWire = (account && kdfOf(account)) ?? {
          algorithm: "argon2id",
          memoryKiB: DEFAULT_KDF.memoryKiB,
          passes: DEFAULT_KDF.passes,
          parallelism: DEFAULT_KDF.parallelism,
          salt: Buffer.from(fakeSalt(secretKey, username)).toString(
            "base64url",
          ),
        };
        return { kdf };
      },
    );

    app.post<{ Body: LoginRequest }>(
      "/auth/login",
      { schema: loginSchema },
      async (request, reply): Promise<SessionResponse> => {
        const account = await verifySignIn(
          { db, limits },
          {
            username: request.body.username,
            authKey: request.body.authKey,
            address: request.ip,
          },
        );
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
