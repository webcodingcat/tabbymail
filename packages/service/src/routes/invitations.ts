import type { AcceptInvitationRequest } from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { Invitations } from "../invitations.js";

const base64url = { type: "string", pattern: "^[A-Za-z0-9_-]{1,512}$" };

const tokenParams = {
  type: "object",
  required: ["token"],
  properties: { token: { type: "string", maxLength: 128 } },
};

const acceptSchema = {
  params: tokenParams,
  body: {
    type: "object",
    additionalProperties: false,
    required: [
      "kdf",
      "authKey",
      "wrappedAccountKey",
      "wrappedAccountKeyRecovery",
      "recoveryProof",
      "offlinePublicKey",
      "sharingPublicKey",
      "wrappedSharingPrivateKey",
      "language",
    ],
    properties: {
      kdf: {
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
      authKey: base64url,
      wrappedAccountKey: base64url,
      wrappedAccountKeyRecovery: base64url,
      recoveryProof: base64url,
      offlinePublicKey: base64url,
      sharingPublicKey: base64url,
      wrappedSharingPrivateKey: base64url,
      language: { enum: ["de", "en"] },
    },
  },
};

/** Account setup through an invitation link (no session). */
export function invitationRoutes(invitations: Invitations) {
  return async (app: FastifyInstance): Promise<void> => {
    app.get<{ Params: { token: string } }>(
      "/invitations/:token",
      { schema: { params: tokenParams } },
      async (request) => invitations.get(request.params.token),
    );

    app.post<{ Params: { token: string }; Body: AcceptInvitationRequest }>(
      "/invitations/:token/accept",
      { schema: acceptSchema },
      async (request, reply) => {
        await invitations.accept(request.params.token, request.body);
        return reply.code(204).send();
      },
    );
  };
}
