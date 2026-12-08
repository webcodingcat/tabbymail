import { describe, expect, it } from "vitest";
import type {
  DeviceInfo,
  DeviceSessionResponse,
  RegisterDeviceResponse,
} from "@tabbymail/core/api-types";
import {
  MINUTE,
  acceptBody,
  base64url,
  expectError,
  registerDeviceBody,
  startTestService,
  testBytes,
  wrongAuthKeyFor,
  type Session,
  type TestService,
} from "./helpers.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function deviceRows(service: TestService) {
  return service.db.selectFrom("devices").selectAll().execute();
}

function session(service: TestService, bearer: string) {
  return service.deviceApi(bearer, { method: "GET", path: "/device/session" });
}

async function adminAction(
  service: TestService,
  admin: Session,
  accountId: string,
  action: "deactivate" | "activate",
): Promise<void> {
  const response = await service.api({
    method: "POST",
    path: `/admin/accounts/${accountId}/${action}`,
    session: admin,
  });
  expect(response.statusCode, response.body).toBeLessThan(300);
}

async function myDevices(
  service: TestService,
  web: Session,
): Promise<DeviceInfo[]> {
  const response = await service.api({
    method: "GET",
    path: "/me/devices",
    session: web,
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { devices: DeviceInfo[] }).devices;
}

describe("devices", () => {
  it("DEV_01", async () => {
    const service = await startTestService();
    const alice = await service.activeAccount("alice");
    const deviceKey = base64url(testBytes("dev01-device-key", 32));

    const wrong = await service.api({
      method: "POST",
      path: "/devices",
      body: {
        ...registerDeviceBody("alice", { deviceKey }),
        authKey: wrongAuthKeyFor("alice"),
      },
    });
    expectError(wrong, 401, "invalid_credentials");
    expect(await deviceRows(service)).toHaveLength(0);

    const response = await service.api({
      method: "POST",
      path: "/devices",
      body: registerDeviceBody("alice", {
        kind: "desktop",
        deviceName: "Alice's laptop",
        deviceKey,
      }),
    });
    expect(response.statusCode, response.body).toBeGreaterThanOrEqual(200);
    expect(response.statusCode, response.body).toBeLessThan(300);
    const registered = response.json() as RegisterDeviceResponse;
    const accepted = acceptBody("alice");
    expect(registered).toEqual({
      deviceId: expect.stringMatching(UUID),
      credential: expect.any(String),
      accountId: alice.id,
      keys: {
        kdf: accepted.kdf,
        wrappedAccountKey: accepted.wrappedAccountKey,
        keyGeneration: expect.any(Number),
        offlinePublicKey: accepted.offlinePublicKey,
        sharingPublicKey: accepted.sharingPublicKey,
        wrappedSharingPrivateKey: accepted.wrappedSharingPrivateKey,
      },
    });
    expect(Buffer.from(registered.credential, "base64url")).toHaveLength(32);

    const bearer = `Bearer ${registered.deviceId}.${registered.credential}`;
    const opened = await session(service, bearer);
    expect(opened.statusCode, opened.body).toBe(200);
    expect(opened.json() as DeviceSessionResponse).toMatchObject({
      state: "active",
      accountId: alice.id,
      deviceKey,
    });

    const otherCredential = base64url(testBytes("dev01-other-credential", 32));
    expectError(
      await session(
        service,
        `Bearer ${registered.deviceId}.${otherCredential}`,
      ),
      401,
      "unknown_device",
    );
  });

  describe("DEV_05", () => {
    for (const kind of ["webmailer", "mobile", ""]) {
      it(`kind "${kind}"`, async () => {
        const service = await startTestService();
        await service.activeAccount("alice");

        const response = await service.api({
          method: "POST",
          path: "/devices",
          body: registerDeviceBody("alice", { kind }),
        });

        expectError(response, 400, "unknown_client_kind");
        expect(await deviceRows(service)).toHaveLength(0);
      });
    }
  });

  it("DEV_07", async () => {
    const service = await startTestService();
    await service.activeAccount("root", { admin: true });
    const alice = await service.activeAccount("alice");
    const admin = await service.signIn("root");
    const device = await service.registerDevice("alice");

    await adminAction(service, admin, alice.id, "deactivate");

    // expectError checks the whole body: no device key comes along.
    expectError(
      await session(service, device.bearer),
      403,
      "account_deactivated",
    );
    expectError(
      await service.api({
        method: "POST",
        path: "/devices",
        body: registerDeviceBody("alice", { deviceName: "Second device" }),
      }),
      403,
      "account_deactivated",
    );
    expect(await deviceRows(service)).toHaveLength(1);

    await adminAction(service, admin, alice.id, "activate");

    const reopened = await session(service, device.bearer);
    expect(reopened.statusCode, reopened.body).toBe(200);
    expect(reopened.json()).toMatchObject({
      state: "active",
      deviceKey: device.deviceKey,
    });
  });

  it("DEV_03", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    await service.activeAccount("bob");
    const laptopSignIn = new Date(service.clock.now()).toISOString();
    const laptop = await service.registerDevice("alice", {
      deviceName: "Laptop",
    });
    service.clock.advance(5 * MINUTE);
    const desktopSignIn = new Date(service.clock.now()).toISOString();
    const desktop = await service.registerDevice("alice", {
      deviceName: "Desktop",
    });
    const bobs = await service.registerDevice("bob", { deviceName: "Bob's" });
    const web = await service.signIn("alice");

    const listed = await myDevices(service, web);
    expect(listed).toHaveLength(2);
    expect(listed).toEqual(
      expect.arrayContaining([
        {
          id: laptop.id,
          name: "Laptop",
          kind: "desktop",
          firstSignIn: laptopSignIn,
          lastContact: expect.any(String),
        },
        {
          id: desktop.id,
          name: "Desktop",
          kind: "desktop",
          firstSignIn: desktopSignIn,
          lastContact: expect.any(String),
        },
      ]),
    );
    for (const device of listed) {
      expect(new Date(device.lastContact).toISOString()).toBe(
        device.lastContact,
      );
      expect(Date.parse(device.lastContact)).toBeGreaterThanOrEqual(
        Date.parse(device.firstSignIn),
      );
    }

    const locked = await service.api({
      method: "POST",
      path: `/me/devices/${laptop.id}/lock`,
      session: web,
    });
    expect(locked.statusCode, locked.body).toBe(204);
    expect((await myDevices(service, web)).map((d) => d.id)).toEqual([
      desktop.id,
    ]);
    expectError(await session(service, laptop.bearer), 403, "device_locked");

    expectError(
      await service.api({
        method: "POST",
        path: `/me/devices/${bobs.id}/lock`,
        session: web,
      }),
      404,
      "not_found",
    );
    const stillWorking = await session(service, bobs.bearer);
    expect(stillWorking.statusCode, stillWorking.body).toBe(200);
  });
});
