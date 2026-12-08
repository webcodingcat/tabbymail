import type {
  DeviceSessionResponse,
  KdfWire,
  PreloginRequest,
  PreloginResponse,
  PushItem,
  PutSyncItemsRequest,
  PutSyncItemsResponse,
  RegisterDeviceRequest,
  RegisterDeviceResponse,
  SyncEvent,
  SyncItemsResponse,
} from "./api-types.js";
import { fromBase64url, toBase64url } from "./encoding.js";
import {
  apiUrl,
  networkError,
  requestJson,
  toServiceError,
  type Method,
} from "./http.js";
import { deriveMaster, splitMaster, unwrapKey } from "./keys.js";

/** Derives the authKey and the kek from the password and the KDF parameters. */
export type DeriveDeviceKeys = (
  password: string,
  kdf: KdfWire,
) => Promise<{ authKey: Uint8Array; kek: Uint8Array }>;

/** The authKey and the kek, derived on the calling thread. */
export async function deriveDeviceKeys(
  password: string,
  kdf: KdfWire,
): Promise<{ authKey: Uint8Array; kek: Uint8Array }> {
  const { authKey, kek } = splitMaster(
    await deriveMaster(password, { ...kdf, salt: fromBase64url(kdf.salt) }),
  );
  return { authKey, kek };
}

/**
 * Calls of the service's HTTP API for a device (an app). A registered device
 * sends `Authorization: Bearer <deviceId>.<credential>` with every request.
 */
export class DeviceClient {
  readonly #apiUrl: string;
  readonly #fetch: typeof fetch;
  #bearer: string | undefined;

  constructor(options: {
    baseUrl: string;
    fetch?: typeof fetch;
    deviceId?: string;
    credential?: string;
  }) {
    this.#apiUrl = apiUrl(options.baseUrl);
    this.#fetch = options.fetch ?? ((input, init) => fetch(input, init));
    if (options.deviceId !== undefined && options.credential !== undefined) {
      this.#bearer = `${options.deviceId}.${options.credential}`;
    }
  }

  /**
   * Registers this device: prelogin, key derivation (on this thread unless
   * `derive` is given), `POST /devices`, then unwraps the account key with
   * the derived kek. The client keeps the bearer for its later calls.
   */
  async register(input: {
    username: string;
    password: string;
    kind: string;
    name: string;
    deviceKey: Uint8Array;
    derive?: DeriveDeviceKeys;
    /** The code of the second factor, when it is on. */
    totp?: string;
  }): Promise<RegisterDeviceResponse & { accountKey: Uint8Array }> {
    const { kdf } = await this.#request<PreloginResponse>(
      "POST",
      "/auth/prelogin",
      { username: input.username } satisfies PreloginRequest,
    );
    const { authKey, kek } = await (input.derive ?? deriveDeviceKeys)(
      input.password,
      kdf,
    );
    const response = await this.#request<RegisterDeviceResponse>(
      "POST",
      "/devices",
      {
        username: input.username,
        authKey: toBase64url(authKey),
        kind: input.kind,
        name: input.name,
        deviceKey: toBase64url(input.deviceKey),
        ...(input.totp === undefined ? {} : { totp: input.totp }),
      } satisfies RegisterDeviceRequest,
    );
    const accountKey = unwrapKey(
      fromBase64url(response.keys.wrappedAccountKey),
      kek,
    );
    this.#bearer = `${response.deviceId}.${response.credential}`;
    return { ...response, accountKey };
  }

  session(): Promise<DeviceSessionResponse> {
    return this.#request<DeviceSessionResponse>("GET", "/device/session");
  }

  pullItems(since: number): Promise<SyncItemsResponse> {
    return this.#request<SyncItemsResponse>(
      "GET",
      `/sync/items?since=${encodeURIComponent(String(since))}`,
    );
  }

  pushItems(items: PushItem[]): Promise<PutSyncItemsResponse> {
    return this.#request<PutSyncItemsResponse>("PUT", "/sync/items", {
      items,
    } satisfies PutSyncItemsRequest);
  }

  /**
   * Opens `GET /sync/events` and yields its events until the service ends
   * the stream (the iteration returns) or the connection fails (throws
   * `ServiceError(0, "network_error")`); an abort through `signal` returns
   * without an error. Every received chunk, heartbeat comments included,
   * calls `onActivity`.
   */
  async *events(options: {
    signal: AbortSignal;
    onActivity?: () => void;
  }): AsyncGenerator<SyncEvent, void, undefined> {
    const { signal, onActivity } = options;
    let response: Response;
    try {
      response = await this.#fetch(`${this.#apiUrl}/sync/events`, {
        method: "GET",
        headers: { ...this.#authorization(), accept: "text/event-stream" },
        signal,
      });
    } catch {
      if (signal.aborted) return;
      throw networkError();
    }
    if (!response.ok) throw await toServiceError(response);
    if (response.body === null) return;
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    const parser = new EventStreamParser();
    let done = false;
    try {
      for (;;) {
        let chunk: ReadableStreamReadResult<string>;
        try {
          chunk = await reader.read();
        } catch {
          if (signal.aborted) return;
          throw networkError();
        }
        if (chunk.done) {
          done = true;
          return;
        }
        onActivity?.();
        for (const event of parser.push(chunk.value)) yield event;
      }
    } finally {
      if (!done) reader.cancel().catch(() => undefined);
    }
  }

  #authorization(): Record<string, string> {
    return this.#bearer === undefined
      ? {}
      : { authorization: `Bearer ${this.#bearer}` };
  }

  #request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    return requestJson<T>(this.#fetch, `${this.#apiUrl}${path}`, {
      method,
      headers: this.#authorization(),
      body,
    });
  }
}

/**
 * Splits server-sent events into blocks at blank lines. A partial block and
 * a trailing `\r` (whose `\n` may follow in the next chunk) wait for more.
 */
class EventStreamParser {
  #buffer = "";
  #carriageReturn = false;

  push(chunk: string): SyncEvent[] {
    let text = (this.#carriageReturn ? "\r" : "") + chunk;
    this.#carriageReturn = text.endsWith("\r");
    if (this.#carriageReturn) text = text.slice(0, -1);
    this.#buffer += text.replace(/\r\n?/g, "\n");
    const blocks = this.#buffer.split("\n\n");
    this.#buffer = blocks.pop() ?? "";
    const events: SyncEvent[] = [];
    for (const block of blocks) {
      const event = parseBlock(block);
      if (event !== undefined) events.push(event);
    }
    return events;
  }
}

function parseBlock(block: string): SyncEvent | undefined {
  let type = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line === "" || line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") type = value;
    else if (field === "data") data.push(value);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(data.join("\n"));
  } catch {
    return undefined;
  }
  if (typeof payload !== "object" || payload === null) return undefined;
  if (type === "changed" && "revision" in payload) {
    const { revision } = payload;
    if (typeof revision === "number") return { type: "changed", revision };
  }
  if (type === "state" && "state" in payload) {
    const { state } = payload;
    if (state === "active" || state === "locked" || state === "paused") {
      return { type: "state", state };
    }
  }
  return undefined;
}
