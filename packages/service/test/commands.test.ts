import { describe, expect, it, onTestFinished } from "vitest";
import type { AdminAccount } from "@tabbymail/core/api-types";
import { runProgram } from "../src/index.ts";
import {
  BASE_URL,
  SESSION_COOKIE,
  acceptBody,
  authKeyFor,
  expectError,
  startTestService,
  tempDir,
  tokenOf,
  type TestService,
} from "./helpers.ts";

interface ProgramResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** A service on a database file in a fresh data folder, for the commands to share. */
async function serviceWithDataDir(): Promise<{
  service: TestService;
  run(args: string[]): Promise<ProgramResult>;
}> {
  const dir = await tempDir("tabbymail-commands-");
  const started: { service?: TestService } = {};
  onTestFinished(async () => {
    await started.service?.close();
    await dir.remove();
  });
  const service = await startTestService({ dataDir: dir.path });
  started.service = service;
  const env = {
    TABBYMAIL_DATA_DIR: dir.path,
    TABBYMAIL_BASE_URL: BASE_URL.replace(/\/$/, ""),
    TABBYMAIL_LISTEN: "127.0.0.1:0",
    TABBYMAIL_SECRET_KEY: Buffer.alloc(32, 7).toString("base64"),
  };
  return {
    service,
    async run(args) {
      let stdout = "";
      let stderr = "";
      const code = await runProgram(args, {
        env,
        stdout: (text) => {
          stdout += text;
        },
        stderr: (text) => {
          stderr += text;
        },
      });
      return { code, stdout, stderr };
    },
  };
}

/** The invitation link printed on a line of its own. */
function printedLink(output: string): string {
  const line = output
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => /^https?:\/\/\S+\/invite\/[A-Za-z0-9_-]+$/.test(l));
  expect(line, output).toBeDefined();
  return line ?? "";
}

async function accountsOf(
  service: TestService,
  admin: string,
): Promise<AdminAccount[]> {
  const response = await service.api({
    method: "GET",
    path: "/admin/accounts",
    session: await service.signIn(admin),
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { accounts: AdminAccount[] }).accounts;
}

function accountNamed(accounts: AdminAccount[], username: string) {
  return accounts.find((a) => a.username === username);
}

describe("commands", () => {
  it("CLI_01", async () => {
    const { service, run } = await serviceWithDataDir();

    const result = await run(["create-admin", "root", "root@example.org"]);

    expect(result.code, result.stderr).toBe(0);
    const link = printedLink(result.stdout);
    expect(link.startsWith(BASE_URL)).toBe(true);
    const accepted = await service.api({
      method: "POST",
      path: `/invitations/${tokenOf(link)}/accept`,
      body: acceptBody("root"),
    });
    expect(accepted.statusCode, accepted.body).toBe(204);
    const login = await service.login("root", authKeyFor("root"));
    expect(login.statusCode, login.body).toBe(200);
    const cookie = login.cookies.find((c) => c.name === SESSION_COOKIE);
    const session = {
      cookie: cookie?.value ?? "",
      csrfToken: (login.json() as { csrfToken: string }).csrfToken,
    };
    const me = await service.api({ method: "GET", path: "/me", session });
    expect(me.statusCode, me.body).toBe(200);
    expect(me.json()).toMatchObject({ username: "root", isAdmin: true });
  });

  describe("CLI_02", () => {
    const cases: {
      name: string;
      run: (
        service: TestService,
        run: (args: string[]) => Promise<ProgramResult>,
      ) => Promise<void>;
    }[] = [
      {
        name: "invite prints a link",
        run: async (service, run) => {
          const result = await run(["invite", "bob", "bob@example.org"]);
          expect(result.code, result.stderr).toBe(0);
          const link = printedLink(result.stdout);
          const info = await service.api({
            method: "GET",
            path: `/invitations/${tokenOf(link)}`,
          });
          expect(info.statusCode, info.body).toBe(200);
          expect(info.json()).toMatchObject({ username: "bob" });
        },
      },
      {
        name: "accounts lists name, state and right",
        run: async (service, run) => {
          await service.invite("bob");
          const result = await run(["accounts"]);
          expect(result.code, result.stderr).toBe(0);
          const lines = result.stdout.split(/\r?\n/);
          const lineOf = (username: string) =>
            lines.find((l) => new RegExp(`(^|\\s)${username}(\\s|$)`).test(l));
          expect(lineOf("root"), result.stdout).toMatch(/\bactive\b/i);
          expect(lineOf("root"), result.stdout).toMatch(/admin/i);
          expect(lineOf("alice"), result.stdout).toMatch(/\bactive\b/i);
          expect(lineOf("alice"), result.stdout).not.toMatch(/admin/i);
          expect(lineOf("bob"), result.stdout).toMatch(/\binvited\b/i);
        },
      },
      {
        name: "deactivate",
        run: async (service, run) => {
          const result = await run(["deactivate", "alice"]);
          expect(result.code, result.stderr).toBe(0);
          expect(
            accountNamed(await accountsOf(service, "root"), "alice"),
          ).toMatchObject({ state: "deactivated" });
        },
      },
      {
        name: "reactivate",
        run: async (service, run) => {
          expect((await run(["deactivate", "alice"])).code).toBe(0);
          const result = await run(["reactivate", "alice"]);
          expect(result.code, result.stderr).toBe(0);
          expect(
            accountNamed(await accountsOf(service, "root"), "alice"),
          ).toMatchObject({ state: "active" });
        },
      },
      {
        name: "grant-admin",
        run: async (service, run) => {
          const result = await run(["grant-admin", "alice"]);
          expect(result.code, result.stderr).toBe(0);
          expect(
            accountNamed(await accountsOf(service, "root"), "alice"),
          ).toMatchObject({ isAdmin: true });
        },
      },
      {
        name: "revoke-admin",
        run: async (service, run) => {
          expect((await run(["grant-admin", "alice"])).code).toBe(0);
          const result = await run(["revoke-admin", "alice"]);
          expect(result.code, result.stderr).toBe(0);
          expect(
            accountNamed(await accountsOf(service, "root"), "alice"),
          ).toMatchObject({ isAdmin: false });
        },
      },
      {
        name: "delete --yes removes the account",
        run: async (service, run) => {
          const result = await run(["delete", "alice", "--yes"]);
          expect(result.code, result.stderr).toBe(0);
          expect(
            accountNamed(await accountsOf(service, "root"), "alice"),
          ).toBeUndefined();
          expectError(
            await service.login("alice", authKeyFor("alice")),
            401,
            "invalid_credentials",
          );
        },
      },
      {
        name: "delete without --yes changes nothing",
        run: async (service, run) => {
          const before = await accountsOf(service, "root");
          await run(["delete", "alice"]);
          expect(await accountsOf(service, "root")).toEqual(before);
          const login = await service.login("alice", authKeyFor("alice"));
          expect(login.statusCode, login.body).toBe(200);
        },
      },
      {
        name: "deactivate of the only administrator succeeds",
        run: async (service, run) => {
          const result = await run(["deactivate", "root"]);
          expect(result.code, result.stderr).toBe(0);
          expectError(
            await service.login("root", authKeyFor("root")),
            403,
            "account_deactivated",
          );
        },
      },
    ];

    for (const testCase of cases) {
      it(testCase.name, async () => {
        const { service, run } = await serviceWithDataDir();
        await service.activeAccount("root", { admin: true });
        await service.activeAccount("alice");
        await testCase.run(service, run);
      });
    }
  });
});
