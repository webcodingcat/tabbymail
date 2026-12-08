import type {
  MeResponse,
  MyDevicesResponse,
  SetLanguageRequest,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "../db.js";
import type { Devices } from "../devices.js";
import type { EventHub } from "../events.js";
import { requireSession, type SessionStore } from "../sessions.js";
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

/** The signed-in user's own account. */
export function meRoutes(deps: {
  db: Kysely<DatabaseSchema>;
  sessions: SessionStore;
  devices: Devices;
  events: EventHub;
}) {
  const { db, sessions, devices, events } = deps;
  return async (app: FastifyInstance): Promise<void> => {
    app.put<{ Body: SetLanguageRequest }>(
      "/me/language",
      {
        preHandler: requireSession(sessions, { duringSetup: true }),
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
      { preHandler: requireSession(sessions, { duringSetup: true }) },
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
  };
}
