import type { MeResponse, SetLanguageRequest } from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "../db.js";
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

/** The signed-in user's own account. */
export function meRoutes(deps: {
  db: Kysely<DatabaseSchema>;
  sessions: SessionStore;
}) {
  const { db, sessions } = deps;
  return async (app: FastifyInstance): Promise<void> => {
    app.put<{ Body: SetLanguageRequest }>(
      "/me/language",
      { preHandler: requireSession(sessions), schema: languageSchema },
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
      { preHandler: requireSession(sessions) },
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
        };
      },
    );
  };
}
