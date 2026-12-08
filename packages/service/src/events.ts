import type { ServerResponse } from "node:http";
import type { Kysely } from "kysely";
import type { DatabaseSchema } from "./db.js";
import {
  deviceRefusal,
  touchContact,
  type AuthenticatedDevice,
} from "./devices.js";
import type { Clock } from "./types.js";

/** The open `GET /sync/events` streams of the service. */
export interface EventHub {
  /** Takes over a hijacked reply for an authenticated device. */
  open(device: AuthenticatedDevice, raw: ServerResponse): void;
  changed(accountId: string, revision: number): void;
  /** Sends `state` locked to the device's streams and ends them. */
  deviceLocked(deviceId: string): void;
  /** Sends `state` paused to every stream of the account and ends them. */
  devicesPaused(accountId: string): void;
  /** Ends every stream of the account (deactivated or deleted). */
  endAccount(accountId: string): void;
  /** Ends all streams and stops the heartbeat (preClose). */
  closeAll(): void;
}

interface Stream {
  device: AuthenticatedDevice;
  raw: ServerResponse;
}

const HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  // Tells a reverse proxy not to buffer the stream.
  "X-Accel-Buffering": "no",
};

function write(stream: Stream, text: string): void {
  if (stream.raw.writableEnded || stream.raw.destroyed) return;
  stream.raw.write(text);
}

function end(stream: Stream): void {
  if (stream.raw.writableEnded || stream.raw.destroyed) return;
  stream.raw.end();
}

function event(name: string, data: unknown): string {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * A registry of open event streams per account. The heartbeat writes a
 * comment to every stream, counts it as the device's contact, and ends the
 * streams of devices that may no longer be served (a change made by a
 * server command in another process).
 */
export function createEventHub(deps: {
  db: Kysely<DatabaseSchema>;
  clock: Clock;
  heartbeatMs: number;
}): EventHub {
  const byAccount = new Map<string, Set<Stream>>();

  const all = (): Stream[] =>
    [...byAccount.values()].flatMap((streams) => [...streams]);

  const remove = (stream: Stream): void => {
    const streams = byAccount.get(stream.device.accountId);
    if (!streams) return;
    streams.delete(stream);
    if (streams.size === 0) byAccount.delete(stream.device.accountId);
  };

  let beating = false;
  const heartbeat = async (): Promise<void> => {
    if (beating) return;
    beating = true;
    try {
      for (const stream of all()) {
        if ((await deviceRefusal(deps.db, stream.device.id)) !== null) {
          end(stream);
          continue;
        }
        await touchContact(deps, stream.device.id);
        write(stream, ": ping\n\n");
      }
    } catch {
      // The database is gone (shutdown); the next beat tries again.
    } finally {
      beating = false;
    }
  };
  const timer = setInterval(() => void heartbeat(), deps.heartbeatMs);
  timer.unref();

  return {
    open(device, raw) {
      const stream: Stream = { device, raw };
      let streams = byAccount.get(device.accountId);
      if (!streams) {
        streams = new Set();
        byAccount.set(device.accountId, streams);
      }
      streams.add(stream);
      raw.on("close", () => remove(stream));
      raw.writeHead(200, HEADERS);
      raw.write(": open\n\n");
    },

    changed(accountId, revision) {
      for (const stream of byAccount.get(accountId) ?? []) {
        write(stream, event("changed", { revision }));
      }
    },

    deviceLocked(deviceId) {
      for (const stream of all()) {
        if (stream.device.id !== deviceId) continue;
        write(stream, event("state", { state: "locked" }));
        end(stream);
      }
    },

    devicesPaused(accountId) {
      for (const stream of [...(byAccount.get(accountId) ?? [])]) {
        write(stream, event("state", { state: "paused" }));
        end(stream);
      }
    },

    endAccount(accountId) {
      for (const stream of [...(byAccount.get(accountId) ?? [])]) end(stream);
    },

    closeAll() {
      clearInterval(timer);
      for (const stream of all()) end(stream);
    },
  };
}
