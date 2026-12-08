import type {
  AdminAccountsResponse,
  CreateInvitationRequest,
  CreateInvitationResponse,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { Kysely } from "kysely";
import type { Administration } from "../administration.js";
import type { DatabaseSchema } from "../db.js";
import type { Invitations } from "../invitations.js";
import { requireAdmin, type SessionStore } from "../sessions.js";

const idParams = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "string", maxLength: 64 } },
};

const invitationSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["username", "contactAddress", "language"],
    properties: {
      username: { type: "string", maxLength: 256 },
      contactAddress: { type: "string", maxLength: 512 },
      language: { enum: ["de", "en"] },
    },
  },
};

// The web routes keep at least one active administrator.
const PROTECT = { protectLastAdmin: true };

/** Administration through the web session of an administrator. */
export function adminRoutes(deps: {
  db: Kysely<DatabaseSchema>;
  sessions: SessionStore;
  administration: Administration;
  invitations: Invitations;
}) {
  const { administration, invitations } = deps;
  return async (app: FastifyInstance): Promise<void> => {
    app.addHook("preHandler", requireAdmin(deps.sessions, deps.db));

    app.get("/admin/accounts", async (): Promise<AdminAccountsResponse> => ({
      accounts: await administration.list(),
    }));

    app.post<{ Body: CreateInvitationRequest }>(
      "/admin/invitations",
      { schema: invitationSchema },
      async (request): Promise<CreateInvitationResponse> => {
        const { link, mailSent } = await invitations.invite({
          ...request.body,
          isAdmin: false,
        });
        return { link, mailSent };
      },
    );

    const actions: Record<string, (id: string) => Promise<void>> = {
      deactivate: (id) => administration.deactivate(id, PROTECT),
      activate: (id) => administration.reactivate(id),
      "grant-admin": (id) => administration.grantAdmin(id),
      "revoke-admin": (id) => administration.revokeAdmin(id, PROTECT),
    };
    for (const [name, action] of Object.entries(actions)) {
      app.post<{ Params: { id: string } }>(
        `/admin/accounts/:id/${name}`,
        { schema: { params: idParams } },
        async (request, reply) => {
          await action(request.params.id);
          return reply.code(204).send();
        },
      );
    }

    app.delete<{ Params: { id: string } }>(
      "/admin/accounts/:id",
      { schema: { params: idParams } },
      async (request, reply) => {
        await administration.remove(request.params.id, PROTECT);
        return reply.code(204).send();
      },
    );
  };
}
