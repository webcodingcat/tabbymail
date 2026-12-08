// Password change and reset with real crypto: real clients against a service
// listening on 127.0.0.1 with its database in a temporary data folder, and
// a capturing SMTP server for the reset link.
import { randomBytes } from "node:crypto";
import { describe, expect, it, onTestFinished } from "vitest";
import {
  DeviceClient,
  MemorySyncStore,
  ServiceClient,
  SyncClient,
  WrongSecretError,
  newItemId,
  preparePasswordChange,
  prepareResetKeep,
  recoveryProofOf,
  type ItemContent,
} from "../../core/src/index.ts";
import {
  captureSmtp,
  startTestService,
  tempDir,
  type CaptureSmtp,
} from "../../service/test/helpers.ts";
import { waitFor, withDeadline } from "../src/deadline.ts";

const USERNAME = "alice";
const CONTACT_ADDRESS = "alice@example.org";
const PASSWORD = "correct horse battery staple";
const NEW_PASSWORD = "a new password after the change";
const HEARTBEAT_MS = 1_000;
/** Deadline of one request or sync step. */
const STEP_MS = 10_000;
/** Deadline of a step that runs the key derivation. */
const DERIVE_MS = 20_000;
/** What SYNC-07 promises: a change arrives within 5 s. */
const ARRIVAL_MS = 5_000;
const MAIL_MS = 5_000;
const TEST_MS = 90_000;

interface TestDevice {
  sync: SyncClient;
  store: MemorySyncStore;
}

interface World {
  baseUrl: string;
  /** The recovery code shown when the account was set up. */
  recoveryCode: string;
  device(name: string, password: string): Promise<TestDevice>;
  /** Requests a reset and returns the token of the link in the mail. */
  resetToken(): Promise<string>;
}

function step<T>(promise: Promise<T>, what: string): Promise<T> {
  return withDeadline(promise, STEP_MS, what);
}

function derive<T>(promise: Promise<T>, what: string): Promise<T> {
  return withDeadline(promise, DERIVE_MS, what);
}

/** A fetch that keeps the cookies the service sets, as a browser would. */
function cookieFetch(): typeof fetch {
  const cookies = new Map<string, string>();
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    if (cookies.size > 0) {
      headers.set(
        "cookie",
        [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
      );
    }
    const response = await fetch(input, { ...init, headers });
    for (const line of response.headers.getSetCookie()) {
      const pair = line.split(";")[0] ?? "";
      const at = pair.indexOf("=");
      if (at > 0) cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return response;
  };
}

/** The token of the `/reset/<token>` link in a captured mail. */
function resetTokenIn(capture: CaptureSmtp): string | undefined {
  for (const mail of capture.messages) {
    const match = /\/reset\/([A-Za-z0-9_-]+)/.exec(mail.text);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

/** A listening service with the account of `alice`, set up by a real client. */
async function world(): Promise<World> {
  const dir = await tempDir("tabbymail-recovery-");
  const capture = await captureSmtp();
  const syncs: SyncClient[] = [];
  const service = await startTestService({
    dataDir: dir.path,
    heartbeatMs: HEARTBEAT_MS,
    smtp: capture.config,
  });
  // Stops the clients before the service closes and the folder goes.
  onTestFinished(async () => {
    for (const sync of syncs) await step(sync.stop(), "stop");
    await service.close();
    await dir.remove();
  });
  const baseUrl = await service.listen();
  const { token } = await service.invite(USERNAME, {
    contactAddress: CONTACT_ADDRESS,
  });
  const { recoveryCode } = await derive(
    new ServiceClient({ baseUrl }).acceptInvitation(token, PASSWORD, "en"),
    "account setup",
  );
  return {
    baseUrl,
    recoveryCode,
    async device(name, password) {
      const client = new DeviceClient({ baseUrl });
      const registration = await derive(
        client.register({
          username: USERNAME,
          password,
          kind: "desktop",
          name,
          deviceKey: new Uint8Array(randomBytes(32)),
        }),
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
    async resetToken() {
      capture.messages.length = 0;
      await step(
        new ServiceClient({ baseUrl }).requestPasswordReset(USERNAME),
        "reset request",
      );
      let found: string | undefined;
      await waitFor(
        () => Promise.resolve((found = resetTokenIn(capture)) !== undefined),
        MAIL_MS,
        "no reset mail arrived",
      );
      return found ?? "";
    },
  };
}

/** Resets the password keeping the data, as the reset page does. */
async function resetKeep(w: World, newPassword: string): Promise<void> {
  const token = await w.resetToken();
  const client = new ServiceClient({ baseUrl: w.baseUrl });
  const { wrappedAccountKeyRecovery } = await derive(
    client.resetRecoveryKey(token, recoveryProofOf(w.recoveryCode)),
    "recovery key",
  );
  const { request } = await derive(
    prepareResetKeep(w.recoveryCode, newPassword, wrappedAccountKeyRecovery),
    "reset preparation",
  );
  await step(client.completePasswordReset(token, request), "reset");
}

async function contentOf(
  device: TestDevice,
  collection: string,
  id: string,
): Promise<ItemContent | null> {
  return (await device.store.get(collection, id))?.content ?? null;
}

/** Waits until the device's store holds `content` for the signature. */
async function arrives(
  device: TestDevice,
  id: string,
  content: ItemContent,
): Promise<void> {
  const expected = JSON.stringify(content);
  await waitFor(
    async () =>
      JSON.stringify(await contentOf(device, "signature", id)) === expected,
    ARRIVAL_MS,
    `signature ${id} did not arrive`,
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

describe("recovery", () => {
  it(
    "AUTH_05",
    async () => {
      const w = await world();
      const a = await w.device("A", PASSWORD);
      const id = newItemId();
      await step(a.sync.set("signature", id, signature("before")), "set");
      await step(a.sync.syncNow(), "sync of A");

      const owner = new ServiceClient({
        baseUrl: w.baseUrl,
        fetch: cookieFetch(),
      });
      await derive(owner.signIn(USERNAME, PASSWORD), "sign-in");
      const keys = await step(owner.keys(), "keys");
      await expect(
        derive(
          preparePasswordChange("not the password", NEW_PASSWORD, keys),
          "change with a wrong password",
        ),
      ).rejects.toBeInstanceOf(WrongSecretError);
      const change = await derive(
        preparePasswordChange(PASSWORD, NEW_PASSWORD, keys),
        "change preparation",
      );
      await step(owner.changePassword(change), "password change");

      const c = await w.device("C", NEW_PASSWORD);
      await step(c.sync.syncNow(), "sync of C");
      expect(await contentOf(c, "signature", id)).toEqual(signature("before"));
    },
    TEST_MS,
  );

  it(
    "REC_03",
    async () => {
      const w = await world();
      const a = await w.device("A", PASSWORD);
      const first = newItemId();
      const second = newItemId();
      await step(a.sync.set("signature", first, signature("one")), "set");
      await step(a.sync.set("signature", second, signature("two")), "set");
      await step(a.sync.syncNow(), "sync of A");

      await resetKeep(w, NEW_PASSWORD);

      const c = await w.device("C", NEW_PASSWORD);
      await step(c.sync.syncNow(), "sync of C");
      expect(await contentOf(c, "signature", first)).toEqual(signature("one"));
      expect(await contentOf(c, "signature", second)).toEqual(signature("two"));
    },
    TEST_MS,
  );

  it(
    "REC_09",
    async () => {
      const w = await world();
      const a = await w.device("A", PASSWORD);
      const b = await w.device("B", PASSWORD);
      a.sync.start();
      b.sync.start();
      const warmUp = newItemId();
      await step(a.sync.set("signature", warmUp, signature("warm-up")), "set");
      await arrives(b, warmUp, signature("warm-up"));

      await resetKeep(w, NEW_PASSWORD);

      const id = newItemId();
      await step(a.sync.set("signature", id, signature("after")), "set on A");
      await arrives(b, id, signature("after"));
    },
    TEST_MS,
  );
});
