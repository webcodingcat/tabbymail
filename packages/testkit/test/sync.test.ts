// Two real SyncClients with real crypto against a service listening on
// 127.0.0.1 with its database in a temporary data folder.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import {
  DeviceClient,
  MemorySyncStore,
  ServiceClient,
  SyncClient,
  newItemId,
  type ItemContent,
} from "../../core/src/index.ts";
import {
  startTestService,
  tempDir,
  type TestService,
} from "../../service/test/helpers.ts";
import { waitFor, withDeadline } from "../src/deadline.ts";

const USERNAME = "alice";
const PASSWORD = "correct horse battery staple";
const HEARTBEAT_MS = 1_000;
/** Deadline of one request or sync step. */
const STEP_MS = 10_000;
/** Deadline of a registration: it runs the key derivation. */
const REGISTER_MS = 20_000;
/** What SYNC-07 promises: a change arrives within 5 s. */
const ARRIVAL_MS = 5_000;
const TEST_MS = 90_000;

interface TestDevice {
  sync: SyncClient;
  store: MemorySyncStore;
}

interface World {
  /** The data folder of the service. */
  dataDir: string;
  service(): TestService;
  device(name: string): Promise<TestDevice>;
  /** Closes the service and listens again on the same data folder and port. */
  restart(): Promise<void>;
}

function step<T>(promise: Promise<T>, what: string): Promise<T> {
  return withDeadline(promise, STEP_MS, what);
}

/** A listening service with the account of `alice`, set up by a real client. */
async function world(): Promise<World> {
  const dir = await tempDir("tabbymail-sync-");
  const syncs: SyncClient[] = [];
  let service = await startTestService({
    dataDir: dir.path,
    heartbeatMs: HEARTBEAT_MS,
  });
  // Stops the clients before the service closes and the folder goes.
  onTestFinished(async () => {
    for (const sync of syncs) await step(sync.stop(), "stop");
    await service.close();
    await dir.remove();
  });
  const baseUrl = await service.listen();
  const { token } = await service.invite(USERNAME);
  await withDeadline(
    new ServiceClient({ baseUrl }).acceptInvitation(token, PASSWORD, "en"),
    REGISTER_MS,
    "account setup",
  );
  return {
    dataDir: dir.path,
    service: () => service,
    async device(name) {
      const client = new DeviceClient({ baseUrl });
      const registration = await withDeadline(
        client.register({
          username: USERNAME,
          password: PASSWORD,
          kind: "desktop",
          name,
          deviceKey: new Uint8Array(randomBytes(32)),
        }),
        REGISTER_MS,
        `registration of ${name}`,
      );
      const store = new MemorySyncStore();
      const sync = new SyncClient({
        client,
        store,
        accountId: registration.accountId,
        accountKey: registration.accountKey,
        keyGeneration: registration.keys.keyGeneration,
        reconnect: { minMs: 100, maxMs: 500 },
      });
      syncs.push(sync);
      return { sync, store };
    },
    async restart() {
      const port = Number(new URL(baseUrl).port);
      await step(service.close(), "service close");
      service = await startTestService({
        dataDir: dir.path,
        heartbeatMs: HEARTBEAT_MS,
      });
      await service.listen(port);
    },
  };
}

async function contentOf(
  device: TestDevice,
  collection: string,
  id: string,
): Promise<ItemContent | null> {
  return (await device.store.get(collection, id))?.content ?? null;
}

/** Waits until the device's store holds `content` for the entry. */
async function arrives(
  device: TestDevice,
  collection: string,
  id: string,
  content: ItemContent,
  ms = ARRIVAL_MS,
): Promise<void> {
  const expected = JSON.stringify(content);
  await waitFor(
    async () =>
      JSON.stringify(await contentOf(device, collection, id)) === expected,
    ms,
    `${collection} ${id} did not arrive`,
  );
}

function signature(label: string): ItemContent {
  return {
    schema: 1,
    name: `Signature ${label}`,
    html: `<p>${label}</p>`,
    text: label,
  };
}

describe("sync", () => {
  it(
    "SYNC_02",
    async () => {
      const w = await world();
      const a = await w.device("A");
      const b = await w.device("B");
      const mailboxId = newItemId();
      const signatureId = newItemId();
      const mailbox: ItemContent = {
        schema: 1,
        name: "Plain mailbox name 5c1e",
        address: "plain-address-5c1e@example.org",
        displayName: "Plain display name 5c1e",
        imap: { host: "imap.example.org", port: 993, security: "tls" },
        smtp: { host: "smtp.example.org", port: 465, security: "tls" },
        credential: {
          kind: "password",
          username: "plain-login-5c1e",
          syncPassword: true,
        },
        signatureId,
      };
      const sig: ItemContent = {
        schema: 1,
        name: "Plain signature name 5c1e",
        html: "<p>Plain signature html 5c1e</p>",
        text: "Plain signature text 5c1e",
      };
      const password: ItemContent = {
        schema: 1,
        password: "plain-mail-password-5c1e",
      };
      await step(a.sync.set("signature", signatureId, sig), "set signature");
      await step(a.sync.set("mailbox", mailboxId, mailbox), "set mailbox");
      await step(
        a.sync.set("mail-password", mailboxId, password),
        "set mail password",
      );
      await step(a.sync.syncNow(), "sync of A");
      await step(b.sync.syncNow(), "sync of B");

      expect(await contentOf(b, "mailbox", mailboxId)).toEqual(mailbox);
      expect(await contentOf(b, "signature", signatureId)).toEqual(sig);
      expect(await contentOf(b, "mail-password", mailboxId)).toEqual(password);

      const texts = [
        "Plain mailbox name 5c1e",
        "plain-address-5c1e@example.org",
        "Plain display name 5c1e",
        "plain-login-5c1e",
        "Plain signature name 5c1e",
        "Plain signature html 5c1e",
        "Plain signature text 5c1e",
        "plain-mail-password-5c1e",
      ];
      const database = join(w.dataDir, "tabbymail.db");
      for (const file of [database, `${database}-wal`]) {
        if (!existsSync(file)) continue;
        const bytes = readFileSync(file);
        for (const text of texts) {
          expect(
            bytes.includes(Buffer.from(text, "utf8")),
            `${text} in ${file}`,
          ).toBe(false);
        }
      }
    },
    TEST_MS,
  );

  it(
    "SYNC_03",
    async () => {
      const w = await world();
      const a = await w.device("A");
      const b = await w.device("B");
      const id = newItemId();
      await step(a.sync.set("signature", id, signature("first")), "set first");
      await step(b.sync.syncNow(), "sync of B");
      expect(await contentOf(b, "signature", id)).toEqual(signature("first"));

      // A's change reaches the service first, B's later.
      await step(a.sync.set("signature", id, signature("from A")), "set on A");
      await step(a.sync.syncNow(), "push of A");
      await step(b.sync.set("signature", id, signature("from B")), "set on B");
      await step(b.sync.syncNow(), "push of B");
      await step(a.sync.syncNow(), "pull of A");
      await step(b.sync.syncNow(), "pull of B");

      expect(await contentOf(a, "signature", id)).toEqual(signature("from B"));
      expect(await contentOf(b, "signature", id)).toEqual(signature("from B"));
    },
    TEST_MS,
  );

  it(
    "SYNC_04",
    async () => {
      const w = await world();
      const a = await w.device("A");
      const b = await w.device("B");
      const id = newItemId();
      await step(a.sync.set("signature", id, signature("doomed")), "set");
      await step(b.sync.syncNow(), "first sync of B");
      expect(await contentOf(b, "signature", id)).toEqual(signature("doomed"));

      await step(a.sync.remove("signature", id), "remove on A");
      await step(a.sync.syncNow(), "sync of A");
      await step(b.sync.syncNow(), "second sync of B");

      expect(await contentOf(b, "signature", id)).toBeNull();
      expect((await b.store.list("signature")).map((e) => e.id)).not.toContain(
        id,
      );
    },
    TEST_MS,
  );

  it(
    "SYNC_07",
    async () => {
      const w = await world();
      const a = await w.device("A");
      const b = await w.device("B");
      a.sync.start();
      b.sync.start();
      // A first change shows that B's stream is up before the measured one.
      const warmUp = newItemId();
      await step(a.sync.set("signature", warmUp, signature("warm-up")), "set");
      await arrives(b, "signature", warmUp, signature("warm-up"));

      const id = newItemId();
      await step(a.sync.set("signature", id, signature("live")), "set on A");
      await arrives(b, "signature", id, signature("live"));
    },
    TEST_MS,
  );

  it(
    "SYNC_07_Reconnect",
    async () => {
      const w = await world();
      const a = await w.device("A");
      const b = await w.device("B");
      b.sync.start();
      const before = newItemId();
      await step(a.sync.set("signature", before, signature("before")), "set");
      await arrives(b, "signature", before, signature("before"));

      // Cuts B's event stream: the service closes and listens again.
      await w.restart();

      const after = newItemId();
      await step(a.sync.set("signature", after, signature("after")), "set");
      await arrives(b, "signature", after, signature("after"));
    },
    TEST_MS,
  );

  it(
    "SYNC_09",
    async () => {
      const w = await world();
      const a = await w.device("A");
      const b = await w.device("B");
      const kept = newItemId();
      const removed = newItemId();
      b.sync.start();
      await step(a.sync.set("signature", kept, signature("kept v1")), "set");
      await step(a.sync.set("signature", removed, signature("removed")), "set");
      await arrives(b, "signature", kept, signature("kept v1"));
      await arrives(b, "signature", removed, signature("removed"));
      await step(b.sync.stop(), "stop of B");

      const added1 = newItemId();
      const added2 = newItemId();
      await step(a.sync.set("signature", kept, signature("kept v2")), "change");
      await step(a.sync.set("signature", added1, signature("added 1")), "add");
      await step(a.sync.set("signature", added2, signature("added 2")), "add");
      await step(a.sync.remove("signature", removed), "remove");
      await step(a.sync.syncNow(), "sync of A");

      await step(b.sync.syncNow(), "sync of B");
      expect(await contentOf(b, "signature", kept)).toEqual(
        signature("kept v2"),
      );
      expect(await contentOf(b, "signature", added1)).toEqual(
        signature("added 1"),
      );
      expect(await contentOf(b, "signature", added2)).toEqual(
        signature("added 2"),
      );
      expect(await contentOf(b, "signature", removed)).toBeNull();
      expect((await b.store.list("signature")).map((e) => e.id).sort()).toEqual(
        [kept, added1, added2].sort(),
      );
    },
    TEST_MS,
  );
});
