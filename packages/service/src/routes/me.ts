import type {
  AccountKeys,
  ChangePasswordRequest,
  MeResponse,
  MyDevicesResponse,
  SetLanguageRequest,
  SetRecoveryCodeRequest,
  TotpConfirmRequest,
  TotpDisableRequest,
  TotpStartResponse,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { Kysely } from "kysely";
import type { AccountSecurity } from "../account-security.js";
import type { DatabaseSchema } from "../db.js";
import { accountKeys, type Devices } from "../devices.js";
import type { EventHub } from "../events.js";
import type { SecondFactor } from "../second-factor.js";
import {
  requireSession,
  type ActiveSession,
  type SessionStore,
} from "../sessions.js";
import { TOTP_CODE_SCHEMA } from "../sign-in.js";
import { AccountError } from "../types.js";

const languageSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["language"],
    properties: { language: { enum: ["de", "en"] } },
  },
};

const deviceParams = {
  params: {
    type: "object",
    required: ["id"],
    properties: { id: { type: "string", maxLength: 64 } },
  },
};

const base64url = { type: "string", pattern: "^[A-Za-z0-9_-]{1,512}$" };
// 32 bytes as Base64url without padding.
const proof = { type: "string", pattern: "^[A-Za-z0-9_-]{43}$" };

const passwordSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: [
      "authKey",
      "newKdf",
      "newAuthKey",
      "wrappedAccountKey",
      "offlinePublicKey",
    ],
    properties: {
      authKey: base64url,
      totp: TOTP_CODE_SCHEMA,
      newKdf: {
        type: "object",
        additionalProperties: false,
        required: ["algorithm", "memoryKiB", "passes", "parallelism", "salt"],
        properties: {
          algorithm: { const: "argon2id" },
          memoryKiB: { type: "integer", minimum: 8, maximum: 4194304 },
          passes: { type: "integer", minimum: 1, maximum: 100 },
          parallelism: { type: "integer", minimum: 1, maximum: 64 },
          salt: base64url,
        },
      },
      newAuthKey: base64url,
      wrappedAccountKey: base64url,
      offlinePublicKey: base64url,
    },
  },
};

const recoveryCodeSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["authKey", "wrappedAccountKeyRecovery", "recoveryProof"],
    properties: {
      authKey: base64url,
      totp: TOTP_CODE_SCHEMA,
      wrappedAccountKeyRecovery: base64url,
      recoveryProof: proof,
    },
  },
};

const confirmSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["code"],
    properties: { code: TOTP_CODE_SCHEMA },
  },
};

const disableSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["authKey", "code"],
    properties: { authKey: base64url, code: TOTP_CODE_SCHEMA },
  },
};

// The preHandler `requireSession` has set the session.
function sessionOf(request: { session: ActiveSession | null }): ActiveSession {
  if (!request.session) {
    throw new AccountError(401, "not_signed_in", "Not signed in");
  }
  return request.session;
}

/** The signed-in user's own account. */
export function meRoutes(deps: {
  db: Kysely<DatabaseSchema>;
  sessions: SessionStore;
  devices: Devices;
  events: EventHub;
  secondFactor: SecondFactor;
  security: AccountSecurity;
}) {
  const { db, sessions, devices, events, secondFactor, security } = deps;
  const duringSetup = requireSession(sessions, { duringSetup: true });
  return async (app: FastifyInstance): Promise<void> => {
    app.put<{ Body: SetLanguageRequest }>(
      "/me/language",
      {
        preHandler: duringSetup,
        schema: languageSchema,
      },
      async (request, reply) => {
        await db
          .updateTable("accounts")
          .set({ language: request.body.language })
          .where("id", "=", request.session?.accountId ?? "")
          .execute();
        return reply.code(204).send();
      },
    );

    app.get(
      "/me",
      { preHandler: duringSetup },
      async (request): Promise<MeResponse> => {
        const session = request.session;
        const account = session
          ? await db
              .selectFrom("accounts")
              .select([
                "id",
                "username",
                "contact_address",
                "language",
                "is_admin",
                "totp_enabled",
              ])
              .where("id", "=", session.accountId)
              .where("state", "=", "active")
              .executeTakeFirst()
          : undefined;
        if (!session || !account) {
          throw new AccountError(401, "not_signed_in", "Not signed in");
        }
        return {
          id: account.id,
          username: account.username,
          contactAddress: account.contact_address,
          language: account.language,
          isAdmin: account.is_admin === 1,
          csrfToken: session.csrfToken,
          secondFactorOn: account.totp_enabled === 1,
          requiredSteps: session.requiredSteps,
        };
      },
    );

    app.get(
      "/me/devices",
      { preHandler: requireSession(sessions) },
      async (request): Promise<MyDevicesResponse> => ({
        devices: await devices.listForAccount(request.session?.accountId ?? ""),
      }),
    );

    app.post<{ Params: { id: string } }>(
      "/me/devices/:id/lock",
      { preHandler: requireSession(sessions), schema: deviceParams },
      async (request, reply) => {
        await devices.lock(request.session?.accountId ?? "", request.params.id);
        events.deviceLocked(request.params.id);
        return reply.code(204).send();
      },
    );

    app.get(
      "/me/keys",
      { preHandler: requireSession(sessions) },
      async (request): Promise<AccountKeys> => {
        const account = await db
          .selectFrom("accounts")
          .selectAll()
          .where("id", "=", sessionOf(request).accountId)
          .executeTakeFirstOrThrow();
        return accountKeys(account);
      },
    );

    app.put<{ Body: ChangePasswordRequest }>(
      "/me/password",
      { preHandler: requireSession(sessions), schema: passwordSchema },
      async (request, reply) => {
        await security.changePassword(
          sessionOf(request),
          request.ip,
          request.body,
        );
        return reply.code(204).send();
      },
    );

    app.put<{ Body: SetRecoveryCodeRequest }>(
      "/me/recovery-code",
      { preHandler: duringSetup, schema: recoveryCodeSchema },
      async (request, reply) => {
        await security.setRecoveryCode(
          sessionOf(request),
          request.ip,
          request.body,
        );
        return reply.code(204).send();
      },
    );

    app.post(
      "/me/totp/start",
      { preHandler: duringSetup },
      async (request): Promise<TotpStartResponse> =>
        secondFactor.start(sessionOf(request).accountId),
    );

    app.post<{ Body: TotpConfirmRequest }>(
      "/me/totp/confirm",
      { preHandler: duringSetup, schema: confirmSchema },
      async (request, reply) => {
        const confirmed = await secondFactor.confirm(
          sessionOf(request).accountId,
          request.body.code,
        );
        if (!confirmed) {
          throw new AccountError(400, "invalid_code", "The code does not fit");
        }
        return reply.code(204).send();
      },
    );

    app.delete<{ Body: TotpDisableRequest }>(
      "/me/totp",
      { preHandler: requireSession(sessions), schema: disableSchema },
      async (request, reply) => {
        await security.disableSecondFactor(
          sessionOf(request),
          request.ip,
          request.body,
        );
        return reply.code(204).send();
      },
    );
  };
}
