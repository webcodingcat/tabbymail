import { describe, expect, it } from "vitest";
import {
  MINUTE,
  SESSION_COOKIE,
  authKeyFor,
  expectError,
  startTestService,
  wrongAuthKeyFor,
} from "./helpers.ts";

describe("auth", () => {
  it("AUTH_01", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");

    const wrong = await service.login("alice", wrongAuthKeyFor("alice"));
    expectError(wrong, 401, "invalid_credentials");

    const response = await service.login("alice", authKeyFor("alice"));
    expect(response.statusCode, response.body).toBe(200);
    const setCookie = [response.headers["set-cookie"] ?? []]
      .flat()
      .find((line) => line.startsWith(`${SESSION_COOKIE}=`));
    expect(setCookie).toBeDefined();
    expect(setCookie).toMatch(/;\s*HttpOnly/i);
    expect(setCookie).toMatch(/;\s*SameSite=Strict/i);
    const cookie = response.cookies.find((c) => c.name === SESSION_COOKIE);
    const session = {
      cookie: cookie?.value ?? "",
      csrfToken: (response.json() as { csrfToken: string }).csrfToken,
    };
    expect(session.csrfToken).toEqual(expect.any(String));

    const me = await service.api({ method: "GET", path: "/me", session });
    expect(me.statusCode, me.body).toBe(200);
    expect(me.json()).toMatchObject({ username: "alice" });

    const withoutCsrf = await service.api({
      method: "POST",
      path: "/auth/logout",
      session,
      csrf: false,
    });
    expectError(withoutCsrf, 403, "csrf_failed");
  });

  it("AUTH_06_PerAccount", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    // Every attempt comes from another address, so only the name counts.
    let address = 0;
    const next = (): string => `192.0.2.${++address}`;

    for (let i = 0; i < 5; i++) {
      const failed = await service.login(
        "alice",
        wrongAuthKeyFor("alice"),
        next(),
      );
      expectError(failed, 401, "invalid_credentials");
    }
    const locked = await service.login("alice", authKeyFor("alice"), next());
    expectError(locked, 429, "too_many_attempts");

    for (let i = 0; i < 5; i++) {
      const failed = await service.login(
        "nobody",
        wrongAuthKeyFor("nobody"),
        next(),
      );
      expectError(failed, 401, "invalid_credentials");
    }
    const unknownLocked = await service.login(
      "nobody",
      wrongAuthKeyFor("nobody"),
      next(),
    );
    expectError(unknownLocked, 429, "too_many_attempts");

    service.clock.advance(15 * MINUTE + 1_000);
    const again = await service.login("alice", authKeyFor("alice"), next());
    expect(again.statusCode, again.body).toBe(200);
  });

  it("AUTH_06_PerAddress", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const address = "198.51.100.20";

    for (let i = 0; i < 20; i++) {
      const failed = await service.login(
        `stranger${i}`,
        wrongAuthKeyFor(`stranger${i}`),
        address,
      );
      expectError(failed, 401, "invalid_credentials");
    }
    const refused = await service.login("alice", authKeyFor("alice"), address);
    expectError(refused, 429, "too_many_attempts");

    const other = await service.login(
      "alice",
      authKeyFor("alice"),
      "198.51.100.21",
    );
    expect(other.statusCode, other.body).toBe(200);
  });

  it("AUTH_06_TrustedProxy", async () => {
    const proxy = "10.0.0.1";
    const service = await startTestService({ trustedProxies: [proxy] });
    await service.activeAccount("alice");
    const through = (forwardedFor: string, username: string, key: string) =>
      service.api({
        method: "POST",
        path: "/auth/login",
        body: { username, authKey: key },
        remoteAddress: proxy,
        headers: { "x-forwarded-for": forwardedFor },
      });

    // Through the trusted proxy the forwarded address counts.
    for (let i = 0; i < 20; i++) {
      const failed = await through(
        "203.0.113.5",
        `stranger${i}`,
        wrongAuthKeyFor(`stranger${i}`),
      );
      expectError(failed, 401, "invalid_credentials");
    }
    expectError(
      await through("203.0.113.5", "alice", authKeyFor("alice")),
      429,
      "too_many_attempts",
    );
    const otherClient = await through(
      "203.0.113.6",
      "alice",
      authKeyFor("alice"),
    );
    expect(otherClient.statusCode, otherClient.body).toBe(200);

    // From a peer that is not trusted the header is ignored.
    const peer = "198.51.100.7";
    for (let i = 0; i < 20; i++) {
      const failed = await service.api({
        method: "POST",
        path: "/auth/login",
        body: { username: `other${i}`, authKey: wrongAuthKeyFor(`other${i}`) },
        remoteAddress: peer,
        headers: { "x-forwarded-for": `203.0.113.${100 + i}` },
      });
      expectError(failed, 401, "invalid_credentials");
    }
    const spoofed = await service.api({
      method: "POST",
      path: "/auth/login",
      body: { username: "alice", authKey: authKeyFor("alice") },
      remoteAddress: peer,
      headers: { "x-forwarded-for": "203.0.113.200" },
    });
    expectError(spoofed, 429, "too_many_attempts");
  });

  it("AUTH_07_SignOut", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const session = await service.signIn("alice");

    const logout = await service.api({
      method: "POST",
      path: "/auth/logout",
      session,
    });
    expect(logout.statusCode, logout.body).toBeGreaterThanOrEqual(200);
    expect(logout.statusCode, logout.body).toBeLessThan(300);

    const me = await service.api({ method: "GET", path: "/me", session });
    expectError(me, 401, "not_signed_in");
  });

  it("AUTH_07_Idle", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const session = await service.signIn("alice");

    service.clock.advance(29 * MINUTE);
    const kept = await service.api({ method: "GET", path: "/me", session });
    expect(kept.statusCode, kept.body).toBe(200);

    service.clock.advance(30 * MINUTE);
    const ended = await service.api({ method: "GET", path: "/me", session });
    expectError(ended, 401, "not_signed_in");
  });

  it("AUTH_08", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    const prelogin = async (username: string) => {
      const response = await service.api({
        method: "POST",
        path: "/auth/prelogin",
        body: { username },
      });
      expect(response.statusCode, response.body).toBe(200);
      return (response.json() as { kdf: Record<string, unknown> }).kdf;
    };
    const shape = (kdf: Record<string, unknown>) => ({
      keys: Object.keys(kdf).sort(),
      algorithm: kdf.algorithm,
      types: Object.fromEntries(
        Object.entries(kdf).map(([key, value]) => [key, typeof value]),
      ),
      saltBytes: Buffer.from(String(kdf.salt), "base64url").length,
    });

    const real = await prelogin("alice");
    const unknown = await prelogin("nobody");
    expect(shape(unknown)).toEqual(shape(real));
    expect(await prelogin("nobody")).toEqual(unknown);
    expect((await prelogin("somebody")).salt).not.toEqual(unknown.salt);

    const wrongPassword = await service.login(
      "alice",
      wrongAuthKeyFor("alice"),
    );
    const unknownName = await service.login(
      "nobody",
      wrongAuthKeyFor("nobody"),
    );
    expectError(wrongPassword, 401, "invalid_credentials");
    expect(unknownName.statusCode).toBe(wrongPassword.statusCode);
    expect(unknownName.json()).toEqual(wrongPassword.json());
  });
});
