import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { describe, expect, it, onTestFinished } from "vitest";
import type {
  PushItem,
  PutSyncItemsResponse,
  SyncItem,
  SyncItemsResponse,
} from "@tabbymail/core/api-types";
import {
  base64url,
  envelope,
  expectError,
  item,
  push,
  pushOk,
  startTestService,
  tempDir,
  testBytes,
  type TestDevice,
  type TestService,
} from "./helpers.ts";
import { withDeadline } from "../../testkit/src/deadline.ts";

const KIB = 1024;
const MIB = 1024 * KIB;

async function pull(
  service: TestService,
  device: TestDevice,
  since: number,
): Promise<SyncItemsResponse> {
  const response = await service.deviceApi(device.bearer, {
    method: "GET",
    path: `/sync/items?since=${since}`,
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as SyncItemsResponse;
}

/** "METHOD /path" of every route below `/api/v1`, without HEAD, sorted. */
function apiRoutes(server: FastifyInstance): string[] {
  const routes: string[] = [];
  const stack: string[] = [];
  const tree = server.printRoutes({ commonPrefix: false });
  for (const line of tree.split(/\r?\n/)) {
    const match = /^((?:│ {3}| {4})*)(?:├── |└── )(.*?)(?: \(([^)]*)\))?$/.exec(
      line,
    );
    if (!match) continue;
    const depth = (match[1] ?? "").length / 4;
    stack.length = depth;
    const path = (depth > 0 ? (stack[depth - 1] ?? "") : "") + (match[2] ?? "");
    stack[depth] = path;
    if (!path.startsWith("/api/v1/")) continue;
    for (const method of (match[3] ?? "").split(/,\s*/)) {
      if (method && method !== "HEAD") {
        routes.push(`${method} ${path.slice("/api/v1".length)}`);
      }
    }
  }
  return routes.sort();
}

describe("sync", () => {
  describe("SYNC_01", () => {
    for (const collection of [
      "mailbox",
      "mail-password",
      "signature",
      "setting",
      "own-key",
      "peer-key",
    ]) {
      it(collection, async () => {
        const service = await startTestService();
        await service.activeAccount("alice");
        const device = await service.registerDevice("alice");
        const entry = item(device, { collection });

        const revision = await pushOk(service, device, [entry]);

        const pulled = await pull(service, device, 0);
        expect(pulled.items).toEqual([{ ...entry, revision }]);
        expect(pulled.revision).toBe(revision);
      });
    }
  });

  it("SYNC_03", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const first = await service.registerDevice("alice");
    const second = await service.registerDevice("alice");
    const id = randomUUID();
    const earlier = item(first, { id, envelope: envelope("earlier") });
    const later = item(second, { id, envelope: envelope("later") });

    const earlierRevision = await pushOk(service, first, [earlier]);
    const laterRevision = await pushOk(service, second, [later]);

    expect(laterRevision).toBeGreaterThan(earlierRevision);
    for (const device of [first, second]) {
      const pulled = await pull(service, device, 0);
      expect(pulled.items).toEqual([{ ...later, revision: laterRevision }]);
    }
  });

  describe("SYNC_04", () => {
    const cases: {
      name: string;
      change: Pick<PushItem, "deleted" | "envelope">;
      accepted: boolean;
    }[] = [
      {
        name: "delete",
        change: { deleted: true, envelope: "" },
        accepted: true,
      },
      {
        name: "delete with an envelope",
        change: { deleted: true, envelope: envelope("still here") },
        accepted: false,
      },
      {
        name: "write without an envelope",
        change: { deleted: false, envelope: "" },
        accepted: false,
      },
    ];
    for (const testCase of cases) {
      it(testCase.name, async () => {
        const service = await startTestService();
        await service.activeAccount("alice");
        const device = await service.registerDevice("alice");
        const written = item(device, { collection: "signature" });
        const before = await pushOk(service, device, [written]);

        const response = await push(service, device, [
          { ...written, ...testCase.change },
        ]);

        if (!testCase.accepted) {
          expectError(response, 400, "validation_error");
          return;
        }
        expect(response.statusCode, response.body).toBe(200);
        const revision = (response.json() as PutSyncItemsResponse).revision;
        const expected: SyncItem = {
          ...written,
          deleted: true,
          envelope: "",
          revision,
        };
        expect((await pull(service, device, before)).items).toEqual([expected]);
        expect((await pull(service, device, 0)).items).toEqual([expected]);
      });
    }
  });

  it("SYNC_09", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const device = await service.registerDevice("alice");
    const written: SyncItem[] = [];
    for (let i = 0; i < 5; i++) {
      const entry = item(device);
      written.push({
        ...entry,
        revision: await pushOk(service, device, [entry]),
      });
    }
    const current = written[4]?.revision ?? 0;
    const middle = written[1]?.revision ?? 0;

    expect(await pull(service, device, middle)).toEqual({
      items: written.filter((entry) => entry.revision > middle),
      revision: current,
    });
    expect(await pull(service, device, 0)).toEqual({
      items: written,
      revision: current,
    });
    expect(await pull(service, device, current)).toEqual({
      items: [],
      revision: current,
    });
  });

  it("SYNC_06", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const device = await service.registerDevice("alice");

    // Every route below /api/v1; none of them takes or returns mail.
    expect(apiRoutes(service.server)).toEqual(
      [
        "DELETE /admin/accounts/:id",
        "GET /admin/accounts",
        "GET /device/session",
        "GET /invitations/:token",
        "GET /me",
        "GET /me/devices",
        "GET /me/keys",
        "GET /password-reset/:token",
        "POST /password-reset/:token/complete",
        "POST /password-reset/:token/recovery-key",
        "POST /password-reset/request",
        "DELETE /me/totp",
        "POST /me/totp/confirm",
        "POST /me/totp/start",
        "PUT /me/password",
        "PUT /me/recovery-code",
        "GET /sync/events",
        "GET /sync/items",
        "POST /admin/accounts/:id/activate",
        "POST /admin/accounts/:id/deactivate",
        "POST /admin/accounts/:id/grant-admin",
        "POST /admin/accounts/:id/revoke-admin",
        "POST /admin/invitations",
        "POST /auth/login",
        "POST /auth/logout",
        "POST /auth/prelogin",
        "POST /contact-address/confirm",
        "POST /devices",
        "POST /invitations/:token/accept",
        "POST /me/contact-address",
        "POST /me/devices/:id/lock",
        "PUT /me/language",
        "PUT /sync/items",
      ].sort(),
    );

    expectError(
      await push(service, device, [
        item(device, {
          envelope: base64url(testBytes("too large", 256 * KIB + 1)),
        }),
      ]),
      400,
      "validation_error",
    );

    const upload: PushItem[] = [];
    for (let size = 0; size <= 4 * MIB; size += 256 * KIB) {
      upload.push(
        item(device, {
          envelope: base64url(testBytes(`part ${size}`, 256 * KIB)),
        }),
      );
    }
    expectError(await push(service, device, upload), 413, "body_too_large");
  });

  it("DEV_08", async () => {
    const dir = await tempDir("tabbymail-dev08-");
    const started: { service?: TestService } = {};
    onTestFinished(async () => {
      await started.service?.close();
      await dir.remove();
    });
    const service = await startTestService({ dataDir: dir.path });
    started.service = service;
    await service.activeAccount("root", { admin: true });
    const victim = await service.activeAccount("victoria");
    const admin = await service.signIn("root");
    const device = await service.registerDevice("victoria");
    const entries = ["mailbox", "signature", "own-key"].map((collection) =>
      item(device, { collection, envelope: envelope(collection, 160) }),
    );
    await pushOk(service, device, entries);
    const dbFile = join(dir.path, "tabbymail.db");
    const fileContents = async (): Promise<Buffer> => {
      const parts = [await readFile(dbFile)];
      try {
        parts.push(await readFile(`${dbFile}-wal`));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
      return Buffer.concat(parts);
    };
    const envelopes = entries.map((entry) =>
      Buffer.from(entry.envelope, "base64url"),
    );
    // The check below is only meaningful if the envelopes were on disk before.
    const before = await fileContents();
    for (const bytes of envelopes) expect(before.includes(bytes)).toBe(true);

    const deleted = await service.api({
      method: "DELETE",
      path: `/admin/accounts/${victim.id}`,
      session: admin,
    });
    expect(deleted.statusCode, deleted.body).toBeLessThan(300);

    expect(
      await service.db
        .selectFrom("devices")
        .selectAll()
        .where("account_id", "=", victim.id)
        .execute(),
    ).toEqual([]);
    expect(
      await service.db
        .selectFrom("items")
        .selectAll()
        .where("account_id", "=", victim.id)
        .execute(),
    ).toEqual([]);
    expectError(
      await service.deviceApi(device.bearer, {
        method: "GET",
        path: "/device/session",
      }),
      401,
      "unknown_device",
    );
    const after = await fileContents();
    for (const bytes of envelopes) expect(after.includes(bytes)).toBe(false);
  });

  describe("DEV_07_Routes", () => {
    type Refusal = {
      status: number;
      code: "account_deactivated" | "device_locked" | "unknown_device";
    };
    const refusals: Refusal[] = [
      { status: 403, code: "account_deactivated" },
      { status: 403, code: "device_locked" },
      { status: 401, code: "unknown_device" },
    ];
    const routes = ["GET /sync/items", "PUT /sync/items", "GET /sync/events"];

    /** Brings the device into the refused state; returns the bearer to use. */
    async function refuse(
      service: TestService,
      device: TestDevice,
      accountId: string,
      code: Refusal["code"],
    ): Promise<string> {
      if (code === "account_deactivated") {
        const admin = await service.signIn("root");
        const response = await service.api({
          method: "POST",
          path: `/admin/accounts/${accountId}/deactivate`,
          session: admin,
        });
        expect(response.statusCode, response.body).toBeLessThan(300);
        return device.bearer;
      }
      if (code === "device_locked") {
        // Set directly: locking through the web routes is DEV_03's subject.
        await service.db
          .updateTable("devices")
          .set({ state: "locked" })
          .where("id", "=", device.id)
          .execute();
        return device.bearer;
      }
      const other = base64url(testBytes("unknown credential", 32));
      return `Bearer ${device.id}.${other}`;
    }

    async function call(
      service: TestService,
      device: TestDevice,
      bearer: string,
      route: string,
    ): Promise<{ status: number; body: unknown; raw: string }> {
      if (route === "GET /sync/events") {
        // A stream never ends for plain inject; read it with a deadline.
        const response = await service.server.inject({
          method: "GET",
          url: "/api/v1/sync/events",
          headers: { authorization: bearer },
          remoteAddress: "127.0.0.1",
          payloadAsStream: true,
        });
        const chunks: Buffer[] = [];
        await withDeadline(
          (async () => {
            for await (const chunk of response.stream()) {
              chunks.push(Buffer.from(chunk as Uint8Array));
            }
          })(),
          2_000,
          "reading the events answer",
        );
        const raw = Buffer.concat(chunks).toString("utf8");
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          body = raw;
        }
        return { status: response.statusCode, body, raw };
      }
      const response =
        route === "PUT /sync/items"
          ? await push(service, device, [item(device)])
          : await service.deviceApi(bearer, {
              method: "GET",
              path: "/sync/items?since=0",
            });
      return {
        status: response.statusCode,
        body: response.json(),
        raw: response.body,
      };
    }

    for (const route of routes) {
      for (const refusal of refusals) {
        it(`${route}, ${refusal.code}`, async () => {
          const service = await startTestService();
          await service.activeAccount("root", { admin: true });
          const alice = await service.activeAccount("alice");
          const device = await service.registerDevice("alice");
          const bearer = await refuse(service, device, alice.id, refusal.code);

          const answer = await call(
            service,
            { ...device, bearer },
            bearer,
            route,
          );

          expect(
            { status: answer.status, body: answer.body },
            answer.raw,
          ).toEqual({
            status: refusal.status,
            body: {
              error: { code: refusal.code, message: expect.any(String) },
            },
          });
        });
      }
    }
  });
});
