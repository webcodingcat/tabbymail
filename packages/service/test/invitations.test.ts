import { describe, expect, it } from "vitest";
import {
  DAY,
  MINUTE,
  acceptBody,
  authKeyFor,
  base64url,
  expectError,
  startTestService,
  testBytes,
  type TestService,
} from "./helpers.ts";

function accept(service: TestService, token: string, name: string) {
  return service.api({
    method: "POST",
    path: `/invitations/${token}/accept`,
    body: acceptBody(name),
  });
}

describe("invitations", () => {
  it("ACC_02", async () => {
    const service = await startTestService();
    const { token } = await service.invite("alice");

    const info = await service.api({
      method: "GET",
      path: `/invitations/${token}`,
    });
    expect(info.statusCode, info.body).toBe(200);
    expect(info.json()).toMatchObject({ username: "alice" });

    const accepted = await accept(service, token, "alice");
    expect(accepted.statusCode, accepted.body).toBe(204);

    const login = await service.login("alice", authKeyFor("alice"));
    expect(login.statusCode, login.body).toBe(200);
  });

  describe("ACC_03", () => {
    const cases: {
      name: string;
      token: (service: TestService) => Promise<string>;
    }[] = [
      {
        name: "unknown token",
        token: async () => base64url(testBytes("unknown-token", 32)),
      },
      {
        name: "withdrawn invitation",
        token: async (service) => {
          const { token, accountId } = await service.invite("bob");
          const session = await service.signIn("root");
          const removed = await service.api({
            method: "DELETE",
            path: `/admin/accounts/${accountId}`,
            session,
          });
          expect(removed.statusCode, removed.body).toBeLessThan(300);
          return token;
        },
      },
      {
        name: "replaced invitation",
        token: async (service) => {
          const { token } = await service.invite("bob");
          await service.invite("bob");
          return token;
        },
      },
    ];

    for (const testCase of cases) {
      it(testCase.name, async () => {
        const service = await startTestService();
        await service.activeAccount("root", { admin: true });
        const token = await testCase.token(service);
        const admin = await service.signIn("root");
        const listAccounts = async () => {
          const response = await service.api({
            method: "GET",
            path: "/admin/accounts",
            session: admin,
          });
          expect(response.statusCode, response.body).toBe(200);
          return response.json() as unknown;
        };
        const before = await listAccounts();

        const response = await accept(service, token, "bob");

        expectError(response, 404, "invalid_invitation");
        expect(await listAccounts()).toEqual(before);
        const login = await service.login("bob", authKeyFor("bob"));
        expectError(login, 401, "invalid_credentials");
      });
    }
  });

  it("ACC_11", async () => {
    const service = await startTestService();

    const used = await service.invite("alice");
    expect((await accept(service, used.token, "alice")).statusCode).toBe(204);
    expectError(
      await accept(service, used.token, "alice"),
      404,
      "invalid_invitation",
    );

    const early = await service.invite("bob");
    const late = await service.invite("carol");

    service.clock.advance(7 * DAY - MINUTE);
    const inTime = await accept(service, early.token, "bob");
    expect(inTime.statusCode, inTime.body).toBe(204);

    service.clock.advance(MINUTE + 1_000);
    expectError(
      await accept(service, late.token, "carol"),
      404,
      "invalid_invitation",
    );
  });
});
