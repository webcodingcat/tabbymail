import type { Readable } from "node:stream";
import { describe, expect, it, onTestFinished } from "vitest";
import {
  item,
  pushOk,
  serviceWithDataDir,
  startTestService,
  type ProgramResult,
  type TestDevice,
  type TestService,
} from "./helpers.ts";
import { withDeadline } from "../../testkit/src/deadline.ts";

/** A heartbeat long enough never to fire within a test. */
const NO_HEARTBEAT_MS = 600_000;

interface ParsedEvent {
  event: string;
  data: string;
}

/** An open `GET /sync/events` read through `inject` with `payloadAsStream`. */
interface EventStream {
  status: number;
  contentType: string;
  /** Everything received so far. */
  text(): string;
  ended(): boolean;
  /** The events (not comments) received so far. */
  events(): ParsedEvent[];
  /** Number of `: ping` comment lines received so far. */
  pings(): number;
  /** Waits until `check` holds for what has arrived, with a deadline. */
  until(check: () => boolean, ms: number, what: string): Promise<void>;
}

async function openEvents(
  service: TestService,
  device: TestDevice,
): Promise<EventStream> {
  const response = await withDeadline(
    service.server.inject({
      method: "GET",
      url: "/api/v1/sync/events",
      headers: { authorization: device.bearer },
      remoteAddress: "127.0.0.1",
      payloadAsStream: true,
    }),
    2_000,
    "opening the event stream",
  );
  const stream = response.stream() as Readable;
  onTestFinished(() => {
    stream.destroy();
  });
  let text = "";
  let done = false;
  const waiters = new Set<() => void>();
  const notify = (): void => {
    for (const waiter of [...waiters]) waiter();
  };
  stream.on("data", (chunk: Buffer | string) => {
    text += typeof chunk === "string" ? chunk : chunk.toString("utf8");
    notify();
  });
  const finish = (): void => {
    done = true;
    notify();
  };
  stream.on("end", finish);
  stream.on("close", finish);
  stream.on("error", finish);

  const blocks = (): string[] =>
    text
      .replace(/\r\n/g, "\n")
      .split("\n\n")
      .slice(0, done ? undefined : -1);

  return {
    status: response.statusCode,
    contentType: String(response.headers["content-type"] ?? ""),
    text: () => text,
    ended: () => done,
    events: () =>
      blocks().flatMap((block) => {
        let event = "";
        const data: string[] = [];
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).trim());
        }
        return event === "" && data.length === 0
          ? []
          : [{ event: event || "message", data: data.join("\n") }];
      }),
    pings: () =>
      text
        .replace(/\r\n/g, "\n")
        .split("\n")
        .filter((line) => /^:\s?ping\s*$/.test(line)).length,
    until(check, ms, what) {
      if (check()) return Promise.resolve();
      let waiter: (() => void) | undefined;
      const reached = new Promise<void>((resolve) => {
        waiter = () => {
          if (check()) resolve();
        };
        waiters.add(waiter);
      });
      return withDeadline(reached, ms, what).finally(() => {
        if (waiter) waiters.delete(waiter);
      });
    },
  };
}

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
