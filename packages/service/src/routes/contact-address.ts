import type {
  ChangeContactAddressRequest,
  ConfirmContactAddressRequest,
  ConfirmContactAddressResponse,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { AddressChanges } from "../address-changes.js";
import { requireSession, type SessionStore } from "../sessions.js";

const changeSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["address"],
    properties: { address: { type: "string", maxLength: 1024 } },
  },
};

const confirmSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["token"],
    properties: { token: { type: "string", minLength: 1, maxLength: 128 } },
  },
};

/** Changing the contact address and confirming it through the mailed link. */
export function contactAddressRoutes(deps: {
  sessions: SessionStore;
  changes: AddressChanges;
}) {
  const { sessions, changes } = deps;
  return async (app: FastifyInstance): Promise<void> => {
    app.post<{ Body: ChangeContactAddressRequest }>(
      "/me/contact-address",
      { preHandler: requireSession(sessions), schema: changeSchema },
      async (request, reply) => {
        await changes.request(
          request.session?.accountId ?? "",
          request.body.address,
        );
        return reply.code(204).send();
      },
    );

    app.post<{ Body: ConfirmContactAddressRequest }>(
      "/contact-address/confirm",
      { schema: confirmSchema },
      async (request): Promise<ConfirmContactAddressResponse> =>
        changes.confirm(request.body.token),
    );
  };
}
