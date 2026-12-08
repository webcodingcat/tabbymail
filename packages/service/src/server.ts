import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import { sql, type Kysely } from "kysely";
import type { ServiceConfig } from "./config.js";
import type { DatabaseSchema } from "./db.js";

export interface BuildServerOptions {
  config: ServiceConfig;
  db: Kysely<DatabaseSchema>;
  /** Folder of the built web interface; without it nothing static is served. */
  webRoot?: string;
}

/** Builds the HTTP server of the service without listening. */
export async function buildServer(
  options: BuildServerOptions,
): Promise<FastifyInstance> {
  const { db, webRoot } = options;
  const app = Fastify();

  app.get("/healthz", async (_request, reply) => {
    try {
      await sql`select 1`.execute(db);
      return { status: "ok", database: "ok" };
    } catch {
      return reply.code(503).send({ status: "error", database: "unreachable" });
    }
  });

  if (webRoot !== undefined) {
    await app.register(fastifyStatic, { root: webRoot, prefix: "/" });
  }

  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split("?")[0] ?? "";
    if (
      webRoot !== undefined &&
      (request.method === "GET" || request.method === "HEAD") &&
      servesWebInterface(path)
    ) {
      return reply.code(200).type("text/html").sendFile("index.html");
    }
    return reply.code(404).send({
      error: { code: "not_found", message: `No resource at ${path}` },
    });
  });

  return app;
}

// Paths the web interface routes in the browser: everything that is not
// the API, the health request or a file.
function servesWebInterface(path: string): boolean {
  if (path === "/api/v1" || path.startsWith("/api/v1/")) return false;
  if (path === "/healthz") return false;
  const lastSegment = path.slice(path.lastIndexOf("/") + 1);
  return !lastSegment.includes(".");
}
