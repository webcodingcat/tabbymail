import type {
  CompleteResetRequest,
  PasswordResetRequest,
  ResetRecoveryKeyRequest,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { PasswordResets } from "../password-reset.js";
import { TOTP_CODE_SCHEMA } from "../sign-in.js";

const base64url = { type: "string", pattern: "^[A-Za-z0-9_-]{1,512}$" };
// 32 bytes as Base64url without padding.
const proof = { type: "string", pattern: "^[A-Za-z0-9_-]{43}$" };

const tokenParams = {
  type: "object",
  required: ["token"],
  properties: { token: { type: "string", maxLength: 128 } },
};

const requestSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["username"],
    properties: { username: { type: "string", minLength: 1, maxLength: 64 } },
  },
};

const recoveryKeySchema = {
  params: tokenParams,
  body: {
    type: "object",
    additionalProperties: false,
    required: ["recoveryProof"],
    properties: { recoveryProof: proof },
  },
};

const completeSchema = {
  params: tokenParams,
  body: {
    type: "object",
    additionalProperties: false,
    required: [
      "mode",
      "kdf",
      "authKey",
      "wrappedAccountKey",
      "wrappedAccountKeyRecovery",
      "newRecoveryProof",
      "offlinePublicKey",
    ],
    properties: {
      mode: { enum: ["keep", "empty"] },
      totp: TOTP_CODE_SCHEMA,
      recoveryProof: proof,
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
      newRecoveryProof: proof,
      offlinePublicKey: base64url,
      sharingPublicKey: base64url,
      wrappedSharingPrivateKey: base64url,
    },
  },
};

/** Password reset through a mailed link (no session). */
export function passwordResetRoutes(resets: PasswordResets) {
  return async (app: FastifyInstance): Promise<void> => {
    app.post<{ Body: PasswordResetRequest }>(
      "/password-reset/request",
      { schema: requestSchema },
      async (request, reply) => {
        await resets.request(request.body.username);
        return reply.code(204).send();
      },
    );

    app.get<{ Params: { token: string } }>(
      "/password-reset/:token",
      { schema: { params: tokenParams } },
      async (request) => resets.get(request.params.token),
    );

    app.post<{ Params: { token: string }; Body: ResetRecoveryKeyRequest }>(
      "/password-reset/:token/recovery-key",
      { schema: recoveryKeySchema },
      async (request) =>
        resets.recoveryKey(request.params.token, request.body.recoveryProof),
    );

    app.post<{ Params: { token: string }; Body: CompleteResetRequest }>(
      "/password-reset/:token/complete",
      { schema: completeSchema },
      async (request, reply) => {
        await resets.complete(request.params.token, request.body);
        return reply.code(204).send();
      },
    );
  };
}
