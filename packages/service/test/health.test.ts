import { afterEach, describe, expect, it } from "vitest";
import {
  buildServer,
  migrate,
  openDatabase,
  type ServiceConfig,
} from "../src/index.ts";

const config: ServiceConfig = {
  dataDir: "/data",
  baseUrl: new URL("http://localhost:8080/"),
  listen: { host: "127.0.0.1", port: 0 },
};

const toClose: { close(): Promise<unknown> }[] = [];

afterEach(async () => {
  for (const server of toClose.splice(0)) await server.close();
});

describe("service", () => {
  it("OPS_02_DatabaseReachable", async () => {
    const db = openDatabase(":memory:");
    await migrate(db);
    const server = await buildServer({ config, db });
    toClose.push(server);

    const response = await server.inject({ method: "GET", url: "/healthz" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok", database: "ok" });
    await db.destroy();
  });

  it("OPS_02_DatabaseUnreachable", async () => {
    const db = openDatabase(":memory:");
    await migrate(db);
    const server = await buildServer({ config, db });
    toClose.push(server);
    await db.destroy();

    const response = await server.inject({ method: "GET", url: "/healthz" });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      status: "error",
      database: "unreachable",
    });
  });
});
