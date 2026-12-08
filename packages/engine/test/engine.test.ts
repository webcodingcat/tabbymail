import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildServer, migrate, openDatabase } from "@tabbymail/service";
import type { SystemCheckResult } from "@tabbymail/engine-api";
import { createEngine, ENGINE_VERSION } from "../src/index.ts";

type Server = Awaited<ReturnType<typeof buildServer>>;

let server: Server;
let db: ReturnType<typeof openDatabase>;
let serviceUrl: string;
let dataDir: string;

// A port that was free a moment ago and has no listener now.
async function closedPort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const address = probe.address();
  if (address === null || typeof address === "string") {
    throw new Error("no port");
  }
  await new Promise<void>((resolve, reject) =>
    probe.close((error) => (error ? reject(error) : resolve())),
  );
  return address.port;
}

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "tabbymail-engine-"));
  db = openDatabase(":memory:");
  await migrate(db);
  server = await buildServer({
    config: {
      dataDir,
      baseUrl: new URL("http://127.0.0.1/"),
      listen: { host: "127.0.0.1", port: 0 },
    },
    db,
  });
  serviceUrl = await server.listen({ port: 0, host: "127.0.0.1" });
});

afterAll(async () => {
  await server?.close();
  await db?.destroy();
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
});

describe("engine", () => {
  it("APP_01_SystemCheck", async () => {
    const pkg = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8"),
    ) as { version: string };
    expect(ENGINE_VERSION).toBe(pkg.version);

    const engine = createEngine({ dataDir });

    const ok = await engine.handle({
      id: 1,
      method: "system.check",
      params: { serviceUrl },
    });
    expect(ok).toEqual({
      id: 1,
      result: {
        engineVersion: ENGINE_VERSION,
        service: { status: "ok", database: "ok" },
      } satisfies SystemCheckResult,
    });

    const port = await closedPort();
    const failed = await engine.handle({
      id: 2,
      method: "system.check",
      params: { serviceUrl: `http://127.0.0.1:${port}` },
    });
    expect(failed).toEqual({
      id: 2,
      result: {
        engineVersion: ENGINE_VERSION,
        service: { error: expect.any(String) },
      },
    });
  });
});
