import { describe, expect, it } from "vitest";
import type { LightMyRequestResponse } from "fastify";
import type { RegisterDeviceResponse } from "@tabbymail/core/api-types";
import {
  acceptBody,
  authKeyFor,
  base64url,
  BASE_URL,
  completeBody,
  enableSecondFactor,
  expectError,
  item,
  kdfFor,
  memoryMailer,
  openEvents,
  MINUTE,
  push,
  pushOk,
  recoveryProofFor,
  registerDeviceBody,
  requestReset,
  sessionOf,
  startTestService,
  testBytes,
  TOTP_STEP_MS,
  totpCode,
  wrongRecoveryProofFor,
  wrongTotpCode,
  type DeviceRequest,
  type MemoryMailer,
  type Session,
  type TestDevice,
  type TestService,
} from "./helpers.ts";

/** A heartbeat long enough never to fire within a test. */
const NO_HEARTBEAT_MS = 600_000;
const STREAM_DEADLINE_MS = 2_000;

async function withMailer(): Promise<{
  service: TestService;
  mailer: MemoryMailer;
}> {
  const mailer = memoryMailer();
  const service = await startTestService({
    mailer,
    heartbeatMs: NO_HEARTBEAT_MS,
  });
  return { service, mailer };
}

function resetInfo(
  service: TestService,
  token: string,
): Promise<LightMyRequestResponse> {
  return service.api({ method: "GET", path: `/password-reset/${token}` });
}

function recoveryKey(
  service: TestService,
  token: string,
  recoveryProof: string,
): Promise<LightMyRequestResponse> {
  return service.api({
    method: "POST",
    path: `/password-reset/${token}/recovery-key`,
    body: { recoveryProof },
  });
}

function complete(
  service: TestService,
  token: string,
  body: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  return service.api({
    method: "POST",
    path: `/password-reset/${token}/complete`,
    body,
  });
}

/** Requests a link for `name` and completes it to the keys of `next`. */
async function resetTo(
  service: TestService,
  name: string,
  next: string,
  mode: "keep" | "empty",
): Promise<void> {
  const token = await requestReset(service, name);
  const response = await complete(
    service,
    token,
    completeBody(name, next, mode),
  );
  expect(response.statusCode, response.body).toBe(204);
}

/** `POST /devices` for the account `name` with the password of `keysOf`. */
function registerWith(
  service: TestService,
  name: string,
  keysOf: string,
): Promise<LightMyRequestResponse> {
  return service.api({
    method: "POST",
    path: "/devices",
    body: {
      ...registerDeviceBody(name, {
        deviceName: `${name} new device`,
        deviceKey: base64url(testBytes(`device-key:${name}:new`, 32)),
      }),
      authKey: authKeyFor(keysOf),
    },
  });
}

/** Registers a device of `name` with the password of `keysOf`; expects 2xx. */
async function deviceWith(
  service: TestService,
  name: string,
  keysOf: string,
): Promise<TestDevice> {
  const response = await registerWith(service, name, keysOf);
  expect(response.statusCode, response.body).toBeGreaterThanOrEqual(200);
  expect(response.statusCode, response.body).toBeLessThan(300);
  const registration = response.json() as RegisterDeviceResponse;
  return {
    id: registration.deviceId,
    bearer: `Bearer ${registration.deviceId}.${registration.credential}`,
    credential: registration.credential,
    deviceKey: base64url(testBytes(`device-key:${name}:new`, 32)),
    registration,
  };
}

async function keyGeneration(
  service: TestService,
  session: Session,
): Promise<number> {
  const response = await service.api({
    method: "GET",
    path: "/me/keys",
    session,
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { keyGeneration: number }).keyGeneration;
}

function itemRows(service: TestService, accountId: string) {
  return service.db
    .selectFrom("items")
    .selectAll()
    .where("account_id", "=", accountId)
    .execute();
}

describe("passwordReset", () => {
  it("REC_02", async () => {
    const { service, mailer } = await withMailer();
    const alice = await service.activeAccount("alice");
    const before = mailer.messages.length;

    const token = await requestReset(service, "alice");

    const [mail] = mailer.messages.slice(before);
    expect(mail?.to).toBe(alice.contactAddress);
    const text = `${mail?.subject ?? ""}\n${mail?.text ?? ""}`;
    expect(text).toContain(`${BASE_URL}reset/${token}`);
    expect(text).toMatch(/request/i);
    expect(text).toMatch(/ignore/i);
    const info = await resetInfo(service, token);
    expect(info.statusCode, info.body).toBe(200);
    expect(info.json()).toMatchObject({ username: "alice" });

    const done = await complete(
      service,
      token,
      completeBody("alice", "alice-next", "keep"),
    );
    expect(done.statusCode, done.body).toBe(204);
    expectError(await resetInfo(service, token), 404, "invalid_reset_link");

    const unused = await requestReset(service, "alice");
    service.clock.advance(60 * MINUTE + 1_000);
    expectError(await resetInfo(service, unused), 404, "invalid_reset_link");
  });

  describe("REC_02_Requests", () => {
    /** Sends a request for `username` and expects 204 and no mail. */
    async function expectNothingSent(
      service: TestService,
      mailer: MemoryMailer,
      username: string,
    ): Promise<void> {
      const before = mailer.messages.length;
      const response = await service.api({
        method: "POST",
        path: "/password-reset/request",
        body: { username },
      });
      expect(response.statusCode, response.body).toBe(204);
      expect(mailer.messages.slice(before)).toEqual([]);
    }

    const cases: {
      name: string;
      run(service: TestService, mailer: MemoryMailer): Promise<void>;
    }[] = [
      {
        name: "unknown account",
        run: (service, mailer) => expectNothingSent(service, mailer, "nobody"),
      },
      {
        name: "invited account",
        async run(service, mailer) {
          await service.invite("bob");
          await expectNothingSent(service, mailer, "bob");
        },
      },
      {
        name: "deactivated account",
        async run(service, mailer) {
          await service.activeAccount("root", { admin: true });
          const alice = await service.activeAccount("alice");
          const response = await service.api({
            method: "POST",
            path: `/admin/accounts/${alice.id}/deactivate`,
            session: await service.signIn("root"),
          });
          expect(response.statusCode, response.body).toBeLessThan(300);
          await expectNothingSent(service, mailer, "alice");
        },
      },
      {
        name: "fourth request within an hour",
        async run(service, mailer) {
          await service.activeAccount("alice");
          for (let i = 0; i < 3; i++) {
            await requestReset(service, "alice");
            service.clock.advance(MINUTE);
          }
          await expectNothingSent(service, mailer, "alice");
        },
      },
      {
        name: "newer link voids the earlier one",
        async run(service) {
          await service.activeAccount("alice");
          const earlier = await requestReset(service, "alice");
          const newer = await requestReset(service, "alice");
          expectError(
            await resetInfo(service, earlier),
            404,
            "invalid_reset_link",
          );
          const info = await resetInfo(service, newer);
          expect(info.statusCode, info.body).toBe(200);
        },
      },
    ];

    it.each(cases)("$name", async ({ run }) => {
      const { service, mailer } = await withMailer();
      await run(service, mailer);
    });
  });

  it("REC_03", async () => {
    const { service } = await withMailer();
    const alice = await service.activeAccount("alice");
    const device = await service.registerDevice("alice");
    await pushOk(service, device, [item(device), item(device)]);
    const generation = await keyGeneration(
      service,
      await service.signIn("alice"),
    );
    const items = await itemRows(service, alice.id);
    const token = await requestReset(service, "alice");

    const right = await recoveryKey(service, token, recoveryProofFor("alice"));
    expect(right.statusCode, right.body).toBe(200);
    expect(right.json()).toEqual({
      wrappedAccountKeyRecovery: acceptBody("alice").wrappedAccountKeyRecovery,
    });
    expectError(
      await recoveryKey(service, token, wrongRecoveryProofFor("alice")),
      401,
      "invalid_credentials",
    );

    const done = await complete(
      service,
      token,
      completeBody("alice", "alice-next", "keep"),
    );
    expect(done.statusCode, done.body).toBe(204);

    const session = sessionOf(
      await service.login("alice", authKeyFor("alice-next")),
    );
    expectError(
      await service.login("alice", authKeyFor("alice")),
      401,
      "invalid_credentials",
    );
    expect(await keyGeneration(service, session)).toBe(generation);
    expect(await itemRows(service, alice.id)).toEqual(items);
  });

  it("REC_04", async () => {
    const { service } = await withMailer();
    const alice = await service.activeAccount("alice");
    const device = await service.registerDevice("alice");
    const kept = item(device);
    const removed = item(device);
    await pushOk(service, device, [kept, removed]);
    await pushOk(service, device, [
      { ...removed, deleted: true, envelope: "" },
    ]);
    const generation = await keyGeneration(
      service,
      await service.signIn("alice"),
    );

    await resetTo(service, "alice", "alice-next", "empty");

    const session = sessionOf(
      await service.login("alice", authKeyFor("alice-next")),
    );
    expect(await keyGeneration(service, session)).toBe(generation + 1);
    expect(await itemRows(service, alice.id)).toEqual([]);
    const fresh = await deviceWith(service, "alice", "alice-next");
    expectError(
      await push(service, fresh, [item(fresh, { keyGeneration: generation })]),
      409,
      "stale_key_generation",
    );
  });

  describe("REC_05", () => {
    const cases: {
      name: string;
      run(service: TestService, token: string, secret: string): Promise<void>;
    }[] = [
      {
        name: "keep without a code switches the factor off",
        async run(service, token) {
          const done = await complete(
            service,
            token,
            completeBody("alice", "alice-next", "keep"),
          );
          expect(done.statusCode, done.body).toBe(204);
          const session = sessionOf(
            await service.login("alice", authKeyFor("alice-next")),
          );
          const me = await service.api({ method: "GET", path: "/me", session });
          expect(me.statusCode, me.body).toBe(200);
          expect(me.json()).toMatchObject({
            secondFactorOn: false,
            requiredSteps: ["secondFactor"],
          });
          expectError(
            await registerWith(service, "alice", "alice-next"),
            403,
            "second_factor_setup_required",
          );
        },
      },
      {
        name: "empty without a code",
        async run(service, token) {
          expectError(
            await complete(
              service,
              token,
              completeBody("alice", "alice-next", "empty"),
            ),
            401,
            "second_factor_required",
          );
        },
      },
      {
        name: "empty with a wrong code",
        async run(service, token, secret) {
          expectError(
            await complete(service, token, {
              ...completeBody("alice", "alice-next", "empty"),
              totp: wrongTotpCode(secret, service.clock),
            }),
            401,
            "invalid_credentials",
          );
        },
      },
      {
        name: "empty with the current code keeps the factor on",
        async run(service, token, secret) {
          const done = await complete(service, token, {
            ...completeBody("alice", "alice-next", "empty"),
            totp: totpCode(secret, service.clock),
          });
          expect(done.statusCode, done.body).toBe(204);
          expectError(
            await service.login("alice", authKeyFor("alice-next")),
            401,
            "second_factor_required",
          );
          service.clock.advance(TOTP_STEP_MS);
          const session = sessionOf(
            await service.login("alice", authKeyFor("alice-next"), {
              totp: totpCode(secret, service.clock),
            }),
          );
          const me = await service.api({ method: "GET", path: "/me", session });
          expect(me.statusCode, me.body).toBe(200);
          expect(me.json()).toMatchObject({
            secondFactorOn: true,
            requiredSteps: [],
          });
        },
      },
    ];

    it.each(cases)("$name", async ({ run }) => {
      const { service } = await withMailer();
      await service.activeAccount("alice");
      const secret = await enableSecondFactor(
        service,
        await service.signIn("alice"),
      );
      const token = await requestReset(service, "alice");
      const info = await resetInfo(service, token);
      expect(info.statusCode, info.body).toBe(200);
      expect(info.json()).toEqual({
        username: "alice",
        secondFactorRequired: true,
      });

      await run(service, token, secret);
    });
  });

  it("REC_05_Attempts", async () => {
    const { service } = await withMailer();
    await service.activeAccount("alice");
    const secret = await enableSecondFactor(
      service,
      await service.signIn("alice"),
    );
    const token = await requestReset(service, "alice");
    const wrongCode = (): Promise<LightMyRequestResponse> =>
      complete(service, token, {
        ...completeBody("alice", "alice-next", "empty"),
        totp: wrongTotpCode(secret, service.clock),
      });

    for (let i = 0; i < 2; i++) {
      expectError(
        await recoveryKey(service, token, wrongRecoveryProofFor("alice")),
        401,
        "invalid_credentials",
      );
      expectError(await wrongCode(), 401, "invalid_credentials");
    }
    const stillValid = await resetInfo(service, token);
    expect(stillValid.statusCode, stillValid.body).toBe(200);
    expectError(await wrongCode(), 401, "invalid_credentials");

    expectError(await resetInfo(service, token), 404, "invalid_reset_link");
    expectError(
      await recoveryKey(service, token, recoveryProofFor("alice")),
      404,
      "invalid_reset_link",
    );
    expectError(
      await complete(service, token, {
        ...completeBody("alice", "alice-next", "empty"),
        totp: totpCode(secret, service.clock),
      }),
      404,
      "invalid_reset_link",
    );
  });

  describe("REC_08", () => {
    it.each(["keep", "empty"] as const)("mode %s", async (mode) => {
      const { service } = await withMailer();
      await service.activeAccount("alice");
      const sessions = [
        await service.signIn("alice"),
        await service.signIn("alice"),
      ];

      await resetTo(service, "alice", "alice-next", mode);

      for (const session of sessions) {
        expectError(
          await service.api({ method: "GET", path: "/me", session }),
          401,
          "not_signed_in",
        );
      }
      const next = await requestReset(service, "alice");
      expectError(
        await recoveryKey(service, next, recoveryProofFor("alice")),
        401,
        "invalid_credentials",
      );
      const works = await recoveryKey(
        service,
        next,
        recoveryProofFor("alice-next"),
      );
      expect(works.statusCode, works.body).toBe(200);
      expect(works.json()).toEqual({
        wrappedAccountKeyRecovery:
          acceptBody("alice-next").wrappedAccountKeyRecovery,
      });
    });
  });

  it("REC_09", async () => {
    const { service } = await withMailer();
    await service.activeAccount("alice");
    const device = await service.registerDevice("alice");
    const entries = [item(device), item(device)];
    await pushOk(service, device, entries);

    await resetTo(service, "alice", "alice-next", "keep");

    const session = await service.deviceApi(device.bearer, {
      method: "GET",
      path: "/device/session",
    });
    expect(session.statusCode, session.body).toBe(200);
    expect(session.json()).toMatchObject({
      state: "active",
      kdf: kdfFor("alice-next"),
      offlinePublicKey: acceptBody("alice-next").offlinePublicKey,
    });
    const items = await service.deviceApi(device.bearer, {
      method: "GET",
      path: "/sync/items?since=0",
    });
    expect(items.statusCode, items.body).toBe(200);
    expect(
      (items.json() as { items: { id: string; envelope: string }[] }).items.map(
        ({ id, envelope }) => ({ id, envelope }),
      ),
    ).toEqual(
      expect.arrayContaining(
        entries.map(({ id, envelope }) => ({ id, envelope })),
      ),
    );
  });

  describe("REC_10", () => {
    const cases: {
      name: string;
      request(device: TestDevice): DeviceRequest;
      check(response: LightMyRequestResponse): void;
    }[] = [
      {
        name: "GET /device/session answers paused",
        request: () => ({ method: "GET", path: "/device/session" }),
        check(response) {
          expect(response.statusCode, response.body).toBe(200);
          expect(response.json()).toMatchObject({ state: "paused" });
        },
      },
      {
        name: "GET /sync/items",
        request: () => ({ method: "GET", path: "/sync/items?since=0" }),
        check: (response) => {
          expectError(response, 403, "device_paused");
        },
      },
      {
        name: "PUT /sync/items",
        request: (device) => ({
          method: "PUT",
          path: "/sync/items",
          body: { items: [item(device)] },
        }),
        check: (response) => {
          expectError(response, 403, "device_paused");
        },
      },
      {
        name: "GET /sync/events",
        request: () => ({ method: "GET", path: "/sync/events" }),
        check: (response) => {
          expectError(response, 403, "device_paused");
        },
      },
    ];

    it.each(cases)("$name", async ({ request, check }) => {
      const { service } = await withMailer();
      await service.activeAccount("alice");
      const devices = [
        await service.registerDevice("alice"),
        await service.registerDevice("alice"),
      ];

      await resetTo(service, "alice", "alice-next", "empty");

      for (const device of devices) {
        check(await service.deviceApi(device.bearer, request(device)));
      }
    });
  });

  it("REC_10_Stream", async () => {
    const { service } = await withMailer();
    await service.activeAccount("alice");
    await service.activeAccount("bob");
    const streams = {
      alice: await openEvents(service, await service.registerDevice("alice")),
      bob: await openEvents(service, await service.registerDevice("bob")),
    };
    for (const stream of Object.values(streams)) {
      expect(stream.status, stream.text()).toBe(200);
      await stream.until(
        () => stream.text().length > 0,
        STREAM_DEADLINE_MS,
        "the first comment",
      );
    }

    await resetTo(service, "alice", "alice-next", "empty");

    await streams.alice.until(
      () => streams.alice.ended(),
      STREAM_DEADLINE_MS,
      "the stream of a paused device ending",
    );
    expect(streams.alice.text()).toMatch(
      /event: ?state\r?\ndata: ?[^\n]*paused/,
    );
    expect(streams.bob.ended()).toBe(false);
  });
});
