import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { LightMyRequestResponse } from "fastify";
import { sql } from "kysely";
import { describe, expect, it, onTestFinished } from "vitest";
import type {
  AdminAccount,
  CreateInvitationResponse,
  Language,
} from "@tabbymail/core/api-types";
import {
  BASE_URL,
  authKeyFor,
  captureSmtp,
  expectError,
  startTestService,
  tempDir,
  tokenOf,
  unreachableSmtp,
  type Session,
  type TestService,
} from "./helpers.ts";

function expectSuccess(response: LightMyRequestResponse): void {
  expect(response.statusCode, response.body).toBeGreaterThanOrEqual(200);
  expect(response.statusCode, response.body).toBeLessThan(300);
}

async function listAccounts(
  service: TestService,
  session: Session,
): Promise<AdminAccount[]> {
  const response = await service.api({
    method: "GET",
    path: "/admin/accounts",
    session,
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { accounts: AdminAccount[] }).accounts;
}

function invite(
  service: TestService,
  session: Session,
  username: string,
  language: Language = "en",
) {
  return service.api({
    method: "POST",
    path: "/admin/invitations",
    session,
    body: { username, contactAddress: `${username}@example.org`, language },
  });
}

function accountAction(
  service: TestService,
  session: Session,
  id: string,
  action: "deactivate" | "activate" | "grant-admin" | "revoke-admin" | "delete",
) {
  return action === "delete"
    ? service.api({ method: "DELETE", path: `/admin/accounts/${id}`, session })
    : service.api({
        method: "POST",
        path: `/admin/accounts/${id}/${action}`,
        session,
      });
}

const LINK_PATTERN = new RegExp(
  `^${BASE_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}invite/[A-Za-z0-9_-]+$`,
);

describe("admin", () => {
  it("ACC_01", async () => {
    const capture = await captureSmtp();
    const service = await startTestService({ smtp: capture.config });
    await service.activeAccount("root", { admin: true });
    const admin = await service.signIn("root");
    const before = capture.messages.length;

    const response = await invite(service, admin, "bob");

    expectSuccess(response);
    const answer = response.json() as CreateInvitationResponse;
    expect(answer.link).toMatch(LINK_PATTERN);
    expect(answer.mailSent).toBe(true);
    await capture.waitForMail(before + 1);
    const mail = capture.messages.find((m) => m.to.includes("bob@example.org"));
    expect(mail?.text).toContain(answer.link);
  });

  it("ACC_01_MailFailed", async () => {
    const service = await startTestService({ smtp: await unreachableSmtp() });
    await service.activeAccount("root", { admin: true });
    const admin = await service.signIn("root");

    const response = await invite(service, admin, "bob");

    expectSuccess(response);
    const answer = response.json() as CreateInvitationResponse;
    expect(answer.link).toMatch(LINK_PATTERN);
    expect(answer.mailSent).toBe(false);
    const info = await service.api({
      method: "GET",
      path: `/invitations/${tokenOf(answer.link)}`,
    });
    expect(info.statusCode, info.body).toBe(200);
    expect(info.json()).toMatchObject({ username: "bob" });
    expect(await listAccounts(service, admin)).toContainEqual(
      expect.objectContaining({ username: "bob", state: "invited" }),
    );
  });

  describe("NOTE_03", () => {
    const cases: { language: Language; expected: RegExp; foreign: RegExp }[] = [
      { language: "de", expected: /\bTagen?\b/, foreign: /\bdays\b/ },
      { language: "en", expected: /\bdays\b/, foreign: /\bTagen?\b/ },
    ];

    for (const testCase of cases) {
      it(testCase.language, async () => {
        const capture = await captureSmtp();
        const service = await startTestService({ smtp: capture.config });
        await service.activeAccount("root", { admin: true });
        const admin = await service.signIn("root");
        const before = capture.messages.length;

        expectSuccess(await invite(service, admin, "bob", testCase.language));

        await capture.waitForMail(before + 1);
        const mail = capture.messages.find((m) =>
          m.to.includes("bob@example.org"),
        );
        const text = `${mail?.subject ?? ""}\n${mail?.text ?? ""}`;
        expect(text).toMatch(testCase.expected);
        expect(text).not.toMatch(testCase.foreign);
      });
    }
  });

  it("ACC_04", async () => {
    const service = await startTestService();
    await service.activeAccount("root", { admin: true });
    const alice = await service.activeAccount("alice");
    const admin = await service.signIn("root");
    const session = await service.signIn("alice");

    expectSuccess(await accountAction(service, admin, alice.id, "deactivate"));

    expectError(
      await service.api({ method: "GET", path: "/me", session }),
      401,
      "not_signed_in",
    );
    expectError(
      await service.login("alice", authKeyFor("alice")),
      403,
      "account_deactivated",
    );

    expectSuccess(await accountAction(service, admin, alice.id, "activate"));

    const login = await service.login("alice", authKeyFor("alice"));
    expect(login.statusCode, login.body).toBe(200);
  });

  it("ACC_05", async () => {
    const dir = await tempDir("tabbymail-acc05-");
    const started: { service?: TestService } = {};
    onTestFinished(async () => {
      await started.service?.close();
      await dir.remove();
    });
    const service = await startTestService({ dataDir: dir.path });
    started.service = service;
    const name = "victoria.removed";
    const address = "victoria.contact@removed.example.org";
    await service.activeAccount("root", { admin: true });
    const victim = await service.activeAccount(name, {
      contactAddress: address,
    });
    const admin = await service.signIn("root");
    const session = await service.signIn(name);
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
    // The check below is only meaningful if the data was on disk before.
    expect((await fileContents()).includes(name)).toBe(true);

    expectSuccess(await accountAction(service, admin, victim.id, "delete"));

    expectError(
      await service.api({ method: "GET", path: "/me", session }),
      401,
      "not_signed_in",
    );
    const tables = await sql<{ name: string }>`
      select name from sqlite_master
      where type = 'table' and name not like 'sqlite_%'
    `.execute(service.db);
    for (const { name: table } of tables.rows) {
      const rows = await sql<Record<string, unknown>>`
        select * from ${sql.table(table)}
      `.execute(service.db);
      for (const row of rows.rows) {
        const values = Object.values(row).map((value) =>
          value instanceof Uint8Array
            ? Buffer.from(value).toString("latin1")
            : String(value),
        );
        expect(values, `table ${table}`).not.toContain(victim.id);
        for (const value of values) {
          expect(value, `table ${table}`).not.toContain(name);
          expect(value, `table ${table}`).not.toContain(address);
        }
      }
    }
    const contents = await fileContents();
    expect(contents.includes(name)).toBe(false);
    expect(contents.includes(address)).toBe(false);
  });

  it("ACC_06", async () => {
    const service = await startTestService();
    await service.activeAccount("root", { admin: true });
    const alice = await service.activeAccount("alice");
    const admin = await service.signIn("root");

    expectSuccess(await accountAction(service, admin, alice.id, "grant-admin"));
    const granted = await service.api({
      method: "GET",
      path: "/admin/accounts",
      session: await service.signIn("alice"),
    });
    expect(granted.statusCode, granted.body).toBe(200);

    expectSuccess(
      await accountAction(service, admin, alice.id, "revoke-admin"),
    );
    expectError(
      await service.api({
        method: "GET",
        path: "/admin/accounts",
        session: await service.signIn("alice"),
      }),
      403,
      "forbidden",
    );
  });

  describe("ACC_07", () => {
    const actions = ["deactivate", "delete", "revoke-admin"] as const;
    const changed: Record<
      (typeof actions)[number],
      (accounts: AdminAccount[]) => void
    > = {
      deactivate: (accounts) =>
        expect(accounts).toContainEqual(
          expect.objectContaining({ username: "root", state: "deactivated" }),
        ),
      delete: (accounts) =>
        expect(accounts.map((a) => a.username)).not.toContain("root"),
      "revoke-admin": (accounts) =>
        expect(accounts).toContainEqual(
          expect.objectContaining({ username: "root", isAdmin: false }),
        ),
    };
    const situations = [
      { name: "only administrator", second: "none", refused: true },
      {
        name: "second administrator deactivated",
        second: "deactivated",
        refused: true,
      },
      {
        name: "second administrator active",
        second: "active",
        refused: false,
      },
    ] as const;

    for (const action of actions) {
      for (const situation of situations) {
        it(`${action}, ${situation.name}`, async () => {
          const service = await startTestService();
          const root = await service.activeAccount("root", { admin: true });
          await service.activeAccount("alice");
          const admin = await service.signIn("root");
          let second: Session | undefined;
          if (situation.second !== "none") {
            const ada = await service.activeAccount("ada", { admin: true });
            second = await service.signIn("ada");
            if (situation.second === "deactivated") {
              expectSuccess(
                await accountAction(service, admin, ada.id, "deactivate"),
              );
            }
          }
          const before = await listAccounts(service, admin);

          const response = await accountAction(service, admin, root.id, action);

          if (situation.refused) {
            expectError(response, 409, "last_administrator");
            expect(await listAccounts(service, admin)).toEqual(before);
          } else {
            expectSuccess(response);
            changed[action](await listAccounts(service, second!));
          }
        });
      }
    }
  });
});
