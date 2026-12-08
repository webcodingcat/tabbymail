import type { PushItem, SyncItem } from "./api-types.js";
import type { DeviceClient } from "./device-client.js";
import { fromBase64url, toBase64url } from "./encoding.js";
import { ServiceError } from "./http.js";
import { decryptItem, encryptItem } from "./items.js";
import type { ItemContent } from "./schemas.js";
import type { PendingChange, SyncEntry, SyncStore } from "./sync-store.js";

/** Why a device lost its access to the account's entries. */
export type StateLostCode =
  "device_locked" | "account_deactivated" | "unknown_device";

/** The service refuses uploads above 4 MiB. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** `{"items":[]}` around the items of one upload. */
const UPLOAD_FRAME_BYTES = '{"items":[]}'.length;

/** Groups items into uploads whose JSON body stays within 4 MiB. */
function uploads(items: PushItem[]): PushItem[][] {
  const groups: PushItem[][] = [];
  let group: PushItem[] = [];
  let size = UPLOAD_FRAME_BYTES;
  for (const item of items) {
    // Ids, collections and Base64url envelopes are ASCII: one byte a character.
    const itemSize = JSON.stringify(item).length + 1;
    if (group.length > 0 && size + itemSize > MAX_UPLOAD_BYTES) {
      groups.push(group);
      group = [];
      size = UPLOAD_FRAME_BYTES;
    }
    group.push(item);
    size += itemSize;
  }
  if (group.length > 0) groups.push(group);
  return groups;
}

function stateLostCode(error: unknown): StateLostCode | undefined {
  if (!(error instanceof ServiceError)) return undefined;
  if (error.status === 401 && error.code === "unknown_device") {
    return "unknown_device";
  }
  if (
    error.status === 403 &&
    (error.code === "device_locked" || error.code === "account_deactivated")
  ) {
    return error.code;
  }
  return undefined;
}

/** Resolves after `ms` or at once when `signal` aborts. */
function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = (): void => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done);
  });
}

/**
 * Keeps a device's SyncStore in step with the service: pushes local changes
 * encrypted, pulls and decrypts remote ones, and follows the event stream.
 */
export class SyncClient {
  readonly #client: DeviceClient;
  readonly #store: SyncStore;
  readonly #accountId: string;
  readonly #accountKey: Uint8Array;
  readonly #keyGeneration: number;
  readonly #reconnect: { minMs: number; maxMs: number };
  readonly #watchdogMs: number;
  readonly #changeListeners = new Set<(entries: SyncEntry[]) => void>();
  readonly #lostListeners = new Set<(code: StateLostCode) => void>();
  /** Syncs run one after another. */
  #chain: Promise<void> = Promise.resolve();
  #stopper: AbortController | undefined;
  #loop: Promise<void> | undefined;
  #lost = false;

  constructor(options: {
    client: DeviceClient;
    store: SyncStore;
    accountId: string;
    accountKey: Uint8Array;
    keyGeneration: number;
    reconnect?: { minMs: number; maxMs: number };
    watchdogMs?: number;
  }) {
    this.#client = options.client;
    this.#store = options.store;
    this.#accountId = options.accountId;
    this.#accountKey = options.accountKey;
    this.#keyGeneration = options.keyGeneration;
    this.#reconnect = options.reconnect ?? { minMs: 1000, maxMs: 30_000 };
    this.#watchdogMs = options.watchdogMs ?? 75_000;
  }

  /** Writes the entry locally, queues it, then syncs. */
  async set(
    collection: string,
    id: string,
    content: ItemContent,
  ): Promise<void> {
    await this.#store.queue({ collection, id, content });
    await this.syncNow();
  }

  /** Deletes the entry locally, queues the deletion, then syncs. */
  async remove(collection: string, id: string): Promise<void> {
    await this.#store.queue({ collection, id, content: null });
    await this.syncNow();
  }

  /** Pushes pending changes (in uploads of at most 4 MiB), then pulls since the store's revision. */
  syncNow(): Promise<void> {
    const run = this.#chain.then(() => this.#sync());
    this.#chain = run.catch(() => undefined);
    return run.catch((error: unknown) => {
      const code = stateLostCode(error);
      if (code !== undefined) this.#loseState(code);
      throw error;
    });
  }

  /** Syncs on every connection of the event stream and on each `changed`; reconnects with backoff. */
  start(): void {
    if (this.#loop !== undefined || this.#lost) return;
    const stopper = new AbortController();
    this.#stopper = stopper;
    this.#loop = this.#follow(stopper.signal);
  }

  /** Closes the event stream and waits for the running sync. */
  async stop(): Promise<void> {
    this.#stopper?.abort();
    const loop = this.#loop;
    this.#stopper = undefined;
    this.#loop = undefined;
    await loop;
    await this.#chain;
  }

  onChange(listener: (entries: SyncEntry[]) => void): () => void {
    this.#changeListeners.add(listener);
    return () => this.#changeListeners.delete(listener);
  }

  /** Fires once when the device lost its access; the client stops. */
  onStateLost(listener: (code: StateLostCode) => void): () => void {
    this.#lostListeners.add(listener);
    return () => this.#lostListeners.delete(listener);
  }

  async #sync(): Promise<void> {
    try {
      await this.#push();
      await this.#pull();
    } catch (error) {
      // A kept-alive connection the service or a proxy closed fails once
      // (ECONNRESET); a second try opens a new one. Pushing again is safe.
      if (!(error instanceof ServiceError) || error.status !== 0) throw error;
      await this.#push();
      await this.#pull();
    }
  }

  async #push(): Promise<void> {
    const pending = await this.#store.pending();
    if (pending.length === 0) return;
    const items = pending.map((change) => this.#encrypt(change));
    let offset = 0;
    for (const group of uploads(items)) {
      await this.#client.pushItems(group);
      await this.#store.sent(pending.slice(offset, offset + group.length));
      offset += group.length;
    }
  }

  async #pull(): Promise<void> {
    const since = await this.#store.revision();
    const response = await this.#client.pullItems(since);
    if (response.items.length === 0 && response.revision === since) return;
    const items = [...response.items].sort((a, b) => a.revision - b.revision);
    const entries = items.map((item) => this.#decrypt(item));
    const pendingKeys = new Set(
      (await this.#store.pending()).map((c) => `${c.collection}\u0000${c.id}`),
    );
    await this.#store.applyRemote(entries, response.revision);
    const applied = entries.filter(
      (e) => !pendingKeys.has(`${e.collection}\u0000${e.id}`),
    );
    if (applied.length === 0) return;
    for (const listener of this.#changeListeners) listener(applied);
  }

  #encrypt(change: PendingChange): PushItem {
    const context = {
      accountId: this.#accountId,
      itemId: change.id,
      collection: change.collection,
      keyGeneration: this.#keyGeneration,
    };
    return {
      id: change.id,
      collection: change.collection,
      deleted: change.content === null,
      keyGeneration: this.#keyGeneration,
      envelope:
        change.content === null
          ? ""
          : toBase64url(encryptItem(change.content, this.#accountKey, context)),
    };
  }

  #decrypt(item: SyncItem): SyncEntry {
    if (item.deleted) {
      return { collection: item.collection, id: item.id, content: null };
    }
    const content = decryptItem(
      fromBase64url(item.envelope),
      this.#accountKey,
      {
        accountId: this.#accountId,
        itemId: item.id,
        collection: item.collection,
        keyGeneration: item.keyGeneration,
      },
    );
    return { collection: item.collection, id: item.id, content };
  }

  /** Follows the event stream until `signal` aborts or the device loses its access. */
  async #follow(signal: AbortSignal): Promise<void> {
    let delay = this.#reconnect.minMs;
    while (!signal.aborted) {
      const connection = new AbortController();
      const abort = (): void => connection.abort();
      signal.addEventListener("abort", abort);
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      let connected = false;
      const onActivity = (): void => {
        clearTimeout(watchdog);
        watchdog = setTimeout(abort, this.#watchdogMs);
        if (connected) return;
        // A new connection: fetch what was missed while it was down.
        connected = true;
        delay = this.#reconnect.minMs;
        this.#syncInBackground();
      };
      try {
        for await (const event of this.#client.events({
          signal: connection.signal,
          onActivity,
        })) {
          if (event.type === "changed") {
            this.#syncInBackground();
          } else if (event.state === "locked") {
            this.#loseState("device_locked");
            return;
          }
        }
      } catch (error) {
        const code = stateLostCode(error);
        if (code !== undefined) {
          this.#loseState(code);
          return;
        }
      } finally {
        clearTimeout(watchdog);
        signal.removeEventListener("abort", abort);
      }
      if (signal.aborted) return;
      await pause(delay, signal);
      delay = Math.min(delay * 2, this.#reconnect.maxMs);
    }
  }

  #syncInBackground(): void {
    // Failures are retried on the next event or connection.
    this.syncNow().catch(() => undefined);
  }

  #loseState(code: StateLostCode): void {
    if (this.#lost) return;
    this.#lost = true;
    this.#stopper?.abort();
    this.#stopper = undefined;
    this.#loop = undefined;
    for (const listener of this.#lostListeners) listener(code);
  }
}
