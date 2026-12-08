import type {
  PutSyncItemsRequest,
  PutSyncItemsResponse,
  SyncItemsResponse,
} from "@tabbymail/core/api-types";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "../db.js";
import { requireDevice, type AuthenticatedDevice } from "../devices.js";
import type { EventHub } from "../events.js";
import type { Sync } from "../sync.js";
import type { Clock } from "../types.js";

/** One upload is at most 4 MiB; the app splits larger ones. */
const UPLOAD_LIMIT = 4 * 1024 * 1024;

/** Base64url length (without padding) of the largest envelope, 256 KiB. */
const ENVELOPE_MAX_LENGTH = Math.ceil((256 * 1024 * 4) / 3);

const pullSchema = {
  querystring: {
    type: "object",
    required: ["since"],
    additionalProperties: false,
    properties: {
      since: { type: "string", pattern: "^(0|[1-9][0-9]{0,14})$" },
    },
  },
};

const pushSchema = {
  body: {
    type: "object",
    required: ["items"],
    additionalProperties: false,
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          required: [
            "id",
            "collection",
            "deleted",
            "keyGeneration",
            "envelope",
          ],
          additionalProperties: false,
          properties: {
            id: {
              type: "string",
              pattern:
                "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
            },
            collection: { type: "string", pattern: "^[a-z][a-z0-9-]{0,31}$" },
            deleted: { type: "boolean" },
            keyGeneration: { type: "integer", minimum: 0 },
            envelope: {
              type: "string",
              maxLength: ENVELOPE_MAX_LENGTH,
              pattern: "^[A-Za-z0-9_-]*$",
            },
          },
          // The envelope is empty exactly when the entry is deleted.
          if: { properties: { deleted: { const: true } } },
          then: { properties: { envelope: { type: "string", maxLength: 0 } } },
          else: { properties: { envelope: { type: "string", minLength: 1 } } },
        },
      },
    },
  },
};

function deviceOf(request: FastifyRequest): AuthenticatedDevice {
  if (!request.device) throw new Error("requireDevice did not run");
  return request.device;
}

/** Pulling, pushing and the event stream of a device's account. */
export function syncRoutes(deps: {
  db: Kysely<DatabaseSchema>;
  clock: Clock;
  sync: Sync;
  events: Pick<EventHub, "open" | "changed">;
}) {
  const { sync, events } = deps;
  // Checked before the body is read: an unknown device's upload is not parsed.
  const authenticated = requireDevice(deps);
  return async (app: FastifyInstance): Promise<void> => {
    app.get<{ Querystring: { since: string } }>(
      "/sync/items",
      { onRequest: authenticated, schema: pullSchema },
      async (request): Promise<SyncItemsResponse> =>
        sync.pull(deviceOf(request).accountId, Number(request.query.since)),
    );

    app.put<{ Body: PutSyncItemsRequest }>(
      "/sync/items",
      { onRequest: authenticated, bodyLimit: UPLOAD_LIMIT, schema: pushSchema },
      async (request): Promise<PutSyncItemsResponse> => {
        const { accountId } = deviceOf(request);
        const revision = await sync.push(accountId, request.body.items);
        events.changed(accountId, revision);
        return { revision };
      },
    );

    // Refusals come from the onRequest hook as JSON errors; the stream is
    // taken over only after it.
    app.get(
      "/sync/events",
      { onRequest: authenticated },
      async (request, reply) => {
        const device = deviceOf(request);
        reply.hijack();
        try {
          events.open(device, reply.raw);
        } catch (error) {
          // Fastify's error handler no longer applies after the hijack.
          request.log.error(error);
          reply.raw.destroy();
        }
      },
    );
  };
}
