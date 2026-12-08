import type { ItemContent } from "./schemas.js";

/** One synced entry as a device holds it in plain text. */
export interface SyncEntry {
  collection: string;
  id: string;
  /** `null`: the entry was deleted. */
  content: ItemContent | null;
}

/** A local change that waits to be pushed. */
export type PendingChange = SyncEntry;

/** Where a device keeps its synced state. */
export interface SyncStore {
  revision(): Promise<number>;
  /** Applies remote entries and the new revision in one step; skips entries with a pending change. */
  applyRemote(entries: SyncEntry[], revision: number): Promise<void>;
  get(collection: string, id: string): Promise<SyncEntry | undefined>;
  /** The entries of a collection without deleted ones. */
  list(collection: string): Promise<SyncEntry[]>;
  /** Writes the entry locally and queues it. */
  queue(change: PendingChange): Promise<void>;
  pending(): Promise<PendingChange[]>;
  /** Removes these changes from the queue unless they were queued again since. */
  sent(changes: PendingChange[]): Promise<void>;
}

function keyOf(collection: string, id: string): string {
  return `${collection}\u0000${id}`;
}

function copy<T extends SyncEntry>(entry: T): T {
  return { ...entry, content: structuredClone(entry.content) };
}

/** A SyncStore in memory, for tests and platforms without storage. */
export class MemorySyncStore implements SyncStore {
  #revision = 0;
  readonly #entries = new Map<string, SyncEntry>();
  readonly #pending = new Map<string, PendingChange>();

  revision(): Promise<number> {
    return Promise.resolve(this.#revision);
  }

  applyRemote(entries: SyncEntry[], revision: number): Promise<void> {
    for (const entry of entries) {
      const key = keyOf(entry.collection, entry.id);
      if (this.#pending.has(key)) continue;
      this.#entries.set(key, copy(entry));
    }
    this.#revision = revision;
    return Promise.resolve();
  }

  get(collection: string, id: string): Promise<SyncEntry | undefined> {
    const entry = this.#entries.get(keyOf(collection, id));
    return Promise.resolve(entry === undefined ? undefined : copy(entry));
  }

  list(collection: string): Promise<SyncEntry[]> {
    const entries: SyncEntry[] = [];
    for (const entry of this.#entries.values()) {
      if (entry.collection === collection && entry.content !== null) {
        entries.push(copy(entry));
      }
    }
    return Promise.resolve(entries);
  }

  queue(change: PendingChange): Promise<void> {
    const key = keyOf(change.collection, change.id);
    const queued = copy(change);
    this.#entries.set(key, copy(change));
    // A change queued again moves to the end of the queue.
    this.#pending.delete(key);
    this.#pending.set(key, queued);
    return Promise.resolve();
  }

  pending(): Promise<PendingChange[]> {
    // The queued objects themselves: `sent` recognises them by identity.
    return Promise.resolve([...this.#pending.values()]);
  }

  sent(changes: PendingChange[]): Promise<void> {
    for (const change of changes) {
      const key = keyOf(change.collection, change.id);
      if (this.#pending.get(key) === change) this.#pending.delete(key);
    }
    return Promise.resolve();
  }
}
