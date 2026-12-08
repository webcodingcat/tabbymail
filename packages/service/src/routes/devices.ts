import type {
  DeviceSessionResponse,
  RegisterDeviceRequest,
  RegisterDeviceResponse,
} from "@tabbymail/core/api-types";
import type { FastifyInstance } from "fastify";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "../db.js";
import { requireDevice, type Devices } from "../devices.js";
import { TOTP_CODE_SCHEMA } from "../sign-in.js";
import type { Clock } from "../types.js";

const registerSchema = {
  body: {
    type: "object",
    required: ["username", "authKey", "kind", "name", "deviceKey"],
    additionalProperties: false,
    properties: {
      username: { type: "string", minLength: 1, maxLength: 64 },
      authKey: { type: "string", pattern: "^[A-Za-z0-9_-]{1,128}$" },
      // Any kind is looked up; an unknown one is `unknown_client_kind`.
      kind: { type: "string", maxLength: 64 },
      name: { type: "string", minLength: 1, maxLength: 100 },
      // 32 bytes as Base64url without padding.
      deviceKey: { type: "string", pattern: "^[A-Za-z0-9_-]{43}$" },
      totp: TOTP_CODE_SCHEMA,
    },
  },
};

/** Registration and the session of a device (programs, bearer). */
export function deviceRoutes(deps: {
  db: Kysely<DatabaseSchema>;
  clock: Clock;
  devices: Devices;
}) {
  const { devices } = deps;
  // A paused device still learns its state and keys here.
  const authenticated = requireDevice(deps, { paused: "allow" });
  return async (app: FastifyInstance): Promise<void> => {
    app.post<{ Body: RegisterDeviceRequest }>(
      "/devices",
      { schema: registerSchema },
      async (request): Promise<RegisterDeviceResponse> =>
        devices.register(request.body, request.ip),
    );

    app.get(
      "/device/session",
      { preHandler: authenticated },
      async (request): Promise<DeviceSessionResponse> => {
        if (!request.device) throw new Error("requireDevice did not run");
        return devices.session(request.device);
      },
    );
  };
}
