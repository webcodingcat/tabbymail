import { describe, expect, it } from "vitest";
import {
  item,
  openEvents,
  pushOk,
  serviceWithDataDir,
  startTestService,
  type ProgramResult,
  type TestService,
} from "./helpers.ts";

/** A heartbeat long enough never to fire within a test. */
const NO_HEARTBEAT_MS = 600_000;

describe("events", () => {
  it("SYNC_07", async () => {
    const service = await startTestService({ heartbeatMs: NO_HEARTBEAT_MS });
    await service.activeAccount("alice");
    const deviceA = await service.registerDevice("alice");
    const deviceB = await service.registerDevice("alice");

    const streamB = await openEvents(service, deviceB);
    expect(streamB.status, streamB.text()).toBe(200);
    expect(streamB.contentType).toMatch(/^text\/event-stream/);

    const revision = await pushOk(service, deviceA, [item(deviceA)]);
    await streamB.until(
      () => streamB.events().some((e) => e.event === "changed"),
      5_000,
      "device B receiving `changed`",
    );
    const changed = streamB.events().filter((e) => e.event === "changed");
    expect(changed.map((e) => JSON.parse(e.data) as unknown)).toContainEqual({
      revision,
    });
  });

  it("SYNC_07_Heartbeat", async () => {
    const service = await startTestService({ heartbeatMs: 50 });
    await service.activeAccount("alice");
    const device = await service.registerDevice("alice");

    const stream = await openEvents(service, device);
    expect(stream.status, stream.text()).toBe(200);
    await stream.until(
      () => stream.pings() >= 3,
      2_000,
      "three `: ping` comments",
    );
    expect(stream.events()).toEqual([]);
    expect(stream.ended()).toBe(false);
  });

  describe("DEV_07", () => {
    const cases: {
      name: string;
      heartbeatMs: number;
      deactivate(
        service: TestService,
        run: (args: string[]) => Promise<ProgramResult>,
        accountId: string,
      ): Promise<void>;
    }[] = [
      {
        name: "web administration ends streams at once",
        heartbeatMs: NO_HEARTBEAT_MS,
        async deactivate(service, _run, accountId) {
          const response = await service.api({
            method: "POST",
            path: `/admin/accounts/${accountId}/deactivate`,
            session: await service.signIn("root"),
          });
          expect(response.statusCode, response.body).toBeLessThan(300);
        },
      },
      {
        name: "server command ends streams at the next heartbeat",
        heartbeatMs: 50,
        async deactivate(_service, run) {
          const result = await run(["deactivate", "alice"]);
          expect(result.code, result.stderr).toBe(0);
        },
      },
    ];

    for (const testCase of cases) {
      it(testCase.name, async () => {
        const { service, run } = await serviceWithDataDir({
          heartbeatMs: testCase.heartbeatMs,
        });
        await service.activeAccount("root", { admin: true });
        const alice = await service.activeAccount("alice");
        const laptop = await service.registerDevice("alice");
        const desktop = await service.registerDevice("alice");
        const streams = [
          await openEvents(service, laptop),
          await openEvents(service, desktop),
        ];
        for (const stream of streams) {
          expect(stream.status, stream.text()).toBe(200);
          await stream.until(
            () => stream.text().length > 0,
            2_000,
            "the first comment",
          );
          expect(stream.ended()).toBe(false);
        }

        await testCase.deactivate(service, run, alice.id);

        for (const stream of streams) {
          await stream.until(
            () => stream.ended(),
            2_000,
            "the stream of a deactivated account ending",
          );
        }
      });
    }
  });

  it("DEV_03", async () => {
    const service = await startTestService({ heartbeatMs: 50 });
    await service.activeAccount("alice");
    const laptop = await service.registerDevice("alice");
    const desktop = await service.registerDevice("alice");
    const laptopStream = await openEvents(service, laptop);
    const desktopStream = await openEvents(service, desktop);
    expect(laptopStream.status, laptopStream.text()).toBe(200);
    expect(desktopStream.status, desktopStream.text()).toBe(200);

    const web = await service.signIn("alice");
    const locked = await service.api({
      method: "POST",
      path: `/me/devices/${laptop.id}/lock`,
      session: web,
    });
    expect(locked.statusCode, locked.body).toBe(204);

    await laptopStream.until(
      () => laptopStream.ended(),
      2_000,
      "the removed device's stream ending",
    );
    const states = laptopStream.events().filter((e) => e.event === "state");
    expect(states.map((e) => JSON.parse(e.data) as unknown)).toEqual([
      { state: "locked" },
    ]);

    const pingsBefore = desktopStream.pings();
    await desktopStream.until(
      () => desktopStream.pings() >= pingsBefore + 2,
      2_000,
      "further heartbeats on the other device's stream",
    );
    expect(desktopStream.ended()).toBe(false);
    expect(desktopStream.events().filter((e) => e.event === "state")).toEqual(
      [],
    );
  });
});
