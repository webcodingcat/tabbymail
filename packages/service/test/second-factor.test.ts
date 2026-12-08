import { describe, expect, it } from "vitest";
import type { LightMyRequestResponse } from "fastify";
import type { DeviceInfo } from "@tabbymail/core/api-types";
import {
  SESSION_COOKIE,
  TOTP_STEP_MS,
  authKeyFor,
  base64url,
  enableSecondFactor,
  expectError,
  passwordChangeBody,
  recoveryCodeBody,
  recoveryProofFor,
  registerDeviceBody,
  sessionOf,
  startTestService,
  testBytes,
  totpCode,
  totpSecretBytes,
  wrongAuthKeyFor,
  wrongRecoveryProofFor,
  wrongTotpCode,
  type ApiRequest,
  type Session,
  type TestService,
} from "./helpers.ts";

interface Me {
  secondFactorOn: boolean;
  requiredSteps: string[];
}

async function me(service: TestService, session: Session): Promise<Me> {
  const response = await service.api({ method: "GET", path: "/me", session });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as Me;
}

async function devicesOf(
  service: TestService,
  session: Session,
): Promise<DeviceInfo[]> {
  const response = await service.api({
    method: "GET",
    path: "/me/devices",
    session,
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { devices: DeviceInfo[] }).devices;
}

function setCookies(response: LightMyRequestResponse): string[] {
  return [response.headers["set-cookie"] ?? []]
    .flat()
    .filter((line) => line.startsWith(`${SESSION_COOKIE}=`));
}

/** alice with the second factor on; the clock stands on a fresh step. */
async function aliceWithFactor(
  options: { admin?: boolean } = {},
): Promise<{ service: TestService; session: Session; secret: string }> {
  const service = await startTestService();
  await service.activeAccount("alice", options);
  const session = await service.signIn("alice");
  const secret = await enableSecondFactor(service, session);
  return { service, session, secret };
}

/** alice signed in with her recovery code while the factor was on. */
async function aliceInRecovery(
  options: { admin?: boolean } = {},
): Promise<{ service: TestService; session: Session }> {
  const { service } = await aliceWithFactor(options);
  const session = sessionOf(
    await service.login("alice", authKeyFor("alice"), {
      recoveryProof: recoveryProofFor("alice"),
    }),
  );
  return { service, session };
}

describe("secondFactor", () => {
  it("AUTH_02_SwitchOn", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const session = await service.signIn("alice");

    const start = await service.api({
      method: "POST",
      path: "/me/totp/start",
      session,
    });
    expect(start.statusCode, start.body).toBe(200);
    const { secret, uri } = start.json() as { secret: string; uri: string };
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);

    const parsed = new URL(uri);
    expect(parsed.protocol).toBe("otpauth:");
    expect(parsed.host).toBe("totp");
    expect(decodeURIComponent(parsed.pathname.slice(1))).toBe(
      "Tabbymail:alice (localhost)",
    );
    expect(Object.fromEntries(parsed.searchParams)).toEqual({
      secret,
      issuer: "Tabbymail",
      algorithm: "SHA1",
      digits: "6",
      period: "30",
    });

    const wrong = await service.api({
      method: "POST",
      path: "/me/totp/confirm",
      session,
      body: { code: wrongTotpCode(secret, service.clock) },
    });
    expectError(wrong, 400, "invalid_code");
    expect((await me(service, session)).secondFactorOn).toBe(false);

    const right = await service.api({
      method: "POST",
      path: "/me/totp/confirm",
      session,
      body: { code: totpCode(secret, service.clock) },
    });
    expect(right.statusCode, right.body).toBe(204);
    expect((await me(service, session)).secondFactorOn).toBe(true);

    const again = await service.api({
      method: "POST",
      path: "/me/totp/start",
      session,
    });
    expectError(again, 409, "second_factor_active");
  });

  it("AUTH_02_SignIn", async () => {
    const { service, secret } = await aliceWithFactor();

    const withoutCode = await service.login("alice", authKeyFor("alice"));
    expectError(withoutCode, 401, "second_factor_required");
    expect(setCookies(withoutCode)).toEqual([]);

    const session = sessionOf(
      await service.login("alice", authKeyFor("alice"), {
        totp: totpCode(secret, service.clock),
      }),
    );
    expect((await me(service, session)).secondFactorOn).toBe(true);
    service.clock.advance(TOTP_STEP_MS);

    for (let i = 0; i < 5; i++) {
      const failed = await service.login("alice", authKeyFor("alice"), {
        totp: wrongTotpCode(secret, service.clock),
      });
      expectError(failed, 401, "invalid_credentials");
    }
    const locked = await service.login("alice", authKeyFor("alice"), {
      totp: totpCode(secret, service.clock),
    });
    expectError(locked, 429, "too_many_attempts");
  });

  describe("AUTH_02_CodeWindow", () => {
    const cases: { name: string; offset: number; accepted: boolean }[] = [
      { name: "step before", offset: -1, accepted: true },
      { name: "current step", offset: 0, accepted: true },
      { name: "step after", offset: 1, accepted: true },
      { name: "two steps before", offset: -2, accepted: false },
      { name: "two steps after", offset: 2, accepted: false },
    ];

    it.each(cases)("$name", async ({ offset, accepted }) => {
      const { service, secret } = await aliceWithFactor();
      // Far from the step used to switch the factor on.
      service.clock.advance(5 * TOTP_STEP_MS);

      const response = await service.login("alice", authKeyFor("alice"), {
        totp: totpCode(secret, service.clock, offset),
      });
      if (accepted) {
        expect(response.statusCode, response.body).toBe(200);
      } else {
        expectError(response, 401, "invalid_credentials");
      }
    });

    it("code used once", async () => {
      const { service, secret } = await aliceWithFactor();
      service.clock.advance(5 * TOTP_STEP_MS);
      const code = totpCode(secret, service.clock);

      const first = await service.login("alice", authKeyFor("alice"), {
        totp: code,
      });
      expect(first.statusCode, first.body).toBe(200);
      const second = await service.login("alice", authKeyFor("alice"), {
        totp: code,
      });
      expectError(second, 401, "invalid_credentials");
    });
  });

  it("AUTH_02_Device", async () => {
    const { service, session, secret } = await aliceWithFactor();

    const withoutCode = await service.api({
      method: "POST",
      path: "/devices",
      body: registerDeviceBody("alice"),
    });
    expectError(withoutCode, 401, "second_factor_required");
    expect(await devicesOf(service, session)).toEqual([]);

    const withCode = await service.api({
      method: "POST",
      path: "/devices",
      body: {
        ...registerDeviceBody("alice"),
        totp: totpCode(secret, service.clock),
      },
    });
    expect(withCode.statusCode, withCode.body).toBeGreaterThanOrEqual(200);
    expect(withCode.statusCode, withCode.body).toBeLessThan(300);
    expect(await devicesOf(service, session)).toHaveLength(1);
  });

  it("AUTH_02_SecretSealed", async () => {
    const service = await startTestService();
    const account = await service.activeAccount("alice");
    const session = await service.signIn("alice");
    const secret = await enableSecondFactor(service, session);
    const raw = Buffer.from(totpSecretBytes(secret));
    expect(raw).toHaveLength(20);

    const row = await service.db
      .selectFrom("accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    const textForms = [
      secret,
      raw.toString("hex"),
      raw.toString("base64"),
      raw.toString("base64url"),
    ].map((text) => text.toLowerCase());
    for (const [column, value] of Object.entries(row)) {
      if (typeof value === "string") {
        for (const form of textForms) {
          expect(value.toLowerCase(), column).not.toContain(form);
        }
      } else if (value instanceof Uint8Array) {
        expect(Buffer.from(value).indexOf(raw), column).toBe(-1);
      }
    }

    const { sealSecret, openSecret } = await import("../src/second-factor.ts");
    const plain = testBytes("totp-secret", 20);
    const key = testBytes("server-secret-key", 32);
    const sealed = sealSecret(plain, key);
    expect(base64url(openSecret(sealed, key))).toBe(base64url(plain));
    expect(() =>
      openSecret(sealed, testBytes("other-secret-key", 32)),
    ).toThrow();
  });

  describe("AUTH_03", () => {
    const cases: {
      name: string;
      authKey: string;
      code: (secret: string, service: TestService) => string;
      switchedOff: boolean;
    }[] = [
      {
        name: "right authKey and code",
        authKey: authKeyFor("alice"),
        code: (secret, service) => totpCode(secret, service.clock),
        switchedOff: true,
      },
      {
        name: "wrong authKey",
        authKey: wrongAuthKeyFor("alice"),
        code: (secret, service) => totpCode(secret, service.clock),
        switchedOff: false,
      },
      {
        name: "wrong code",
        authKey: authKeyFor("alice"),
        code: (secret, service) => wrongTotpCode(secret, service.clock),
        switchedOff: false,
      },
    ];

    it.each(cases)("$name", async ({ authKey, code, switchedOff }) => {
      const { service, session, secret } = await aliceWithFactor();

      const response = await service.api({
        method: "DELETE",
        path: "/me/totp",
        session,
        body: { authKey, code: code(secret, service) },
      });
      if (switchedOff) {
        expect(response.statusCode, response.body).toBe(204);
        expect((await me(service, session)).secondFactorOn).toBe(false);
        const plain = await service.login("alice", authKeyFor("alice"));
        expect(plain.statusCode, plain.body).toBe(200);
      } else {
        expectError(response, 401, "invalid_credentials");
        expect((await me(service, session)).secondFactorOn).toBe(true);
        expectError(
          await service.login("alice", authKeyFor("alice")),
          401,
          "second_factor_required",
        );
      }
    });
  });

  it("AUTH_04_SignIn", async () => {
    const { service, session: before } = await aliceWithFactor();

    const wrong = await service.login("alice", authKeyFor("alice"), {
      recoveryProof: wrongRecoveryProofFor("alice"),
    });
    expectError(wrong, 401, "invalid_credentials");
    expect((await me(service, before)).secondFactorOn).toBe(true);

    const session = sessionOf(
      await service.login("alice", authKeyFor("alice"), {
        recoveryProof: recoveryProofFor("alice"),
      }),
    );
    const state = await me(service, session);
    expect(state.secondFactorOn).toBe(false);
    expect(state.requiredSteps).toEqual(["recoveryCode", "secondFactor"]);
  });

  describe("AUTH_04_Guard", () => {
    const cases: { name: string; request: ApiRequest; passes: boolean }[] = [
      {
        name: "GET /me/devices",
        request: { method: "GET", path: "/me/devices" },
        passes: false,
      },
      {
        name: "PUT /me/password",
        request: {
          method: "PUT",
          path: "/me/password",
          body: passwordChangeBody("alice", "alice-new"),
        },
        passes: false,
      },
      {
        name: "GET /admin/accounts",
        request: { method: "GET", path: "/admin/accounts" },
        passes: false,
      },
      {
        name: "GET /me",
        request: { method: "GET", path: "/me" },
        passes: true,
      },
      {
        name: "PUT /me/recovery-code",
        request: {
          method: "PUT",
          path: "/me/recovery-code",
          body: recoveryCodeBody("alice", "alice-2"),
        },
        passes: true,
      },
      {
        name: "POST /me/totp/start",
        request: { method: "POST", path: "/me/totp/start" },
        passes: true,
      },
      {
        name: "POST /auth/logout",
        request: { method: "POST", path: "/auth/logout" },
        passes: true,
      },
    ];

    it.each(cases)("$name", async ({ request, passes }) => {
      const { service, session } = await aliceInRecovery({ admin: true });

      const response = await service.api({ ...request, session });
      if (passes) {
        expect(response.statusCode, response.body).toBeGreaterThanOrEqual(200);
        expect(response.statusCode, response.body).toBeLessThan(300);
      } else {
        expectError(response, 403, "second_factor_setup_required");
      }
    });
  });

  it("AUTH_04_Connect", async () => {
    const { service, session } = await aliceInRecovery();
    const registerWithPassword = () =>
      service.api({
        method: "POST",
        path: "/devices",
        body: registerDeviceBody("alice"),
      });

    expectError(
      await registerWithPassword(),
      403,
      "second_factor_setup_required",
    );

    const oldProofStillWorks = await service.login(
      "alice",
      authKeyFor("alice"),
      { recoveryProof: recoveryProofFor("alice") },
    );
    expect(oldProofStillWorks.statusCode, oldProofStillWorks.body).toBe(200);

    const stored = await service.api({
      method: "PUT",
      path: "/me/recovery-code",
      session,
      body: recoveryCodeBody("alice", "alice-2"),
    });
    expect(stored.statusCode, stored.body).toBe(204);

    const oldProofRefused = await service.login("alice", authKeyFor("alice"), {
      recoveryProof: recoveryProofFor("alice"),
    });
    expectError(oldProofRefused, 401, "invalid_credentials");
    expectError(
      await registerWithPassword(),
      403,
      "second_factor_setup_required",
    );

    const newSecret = await enableSecondFactor(service, session);
    const state = await me(service, session);
    expect(state.requiredSteps).toEqual([]);
    expect(state.secondFactorOn).toBe(true);

    await service.registerDevice("alice", {
      totp: totpCode(newSecret, service.clock),
    });
    expect(await devicesOf(service, session)).toHaveLength(1);
  });

  it("AUTH_04_Unfinished", async () => {
    const { service, session } = await aliceInRecovery();
    const logout = await service.api({
      method: "POST",
      path: "/auth/logout",
      session,
    });
    expect(logout.statusCode, logout.body).toBeLessThan(300);

    expectError(
      await service.login("alice", authKeyFor("alice")),
      401,
      "second_factor_required",
    );
    const again = await service.login("alice", authKeyFor("alice"), {
      recoveryProof: recoveryProofFor("alice"),
    });
    expect(again.statusCode, again.body).toBe(200);
  });
});
