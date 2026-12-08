import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { sql, type Kysely } from "kysely";
import type { ServiceConfig } from "./config.js";
import type { DatabaseSchema } from "./db.js";
import { AccountError, type Clock, type Mailer } from "./types.js";

export interface BuildServerOptions {
  config: ServiceConfig;
  db: Kysely<DatabaseSchema>;
  /** The server secret key (see loadSecretKey). */
  secretKey: Uint8Array;
  /** Folder of the built web interface; without it nothing static is served. */
  webRoot?: string;
  /** Time source; the system clock when absent. */
  clock?: Clock;
  /** Sends the service's mails; null or absent: no mail is sent. */
  mailer?: Mailer | null;
}

// Request bodies of the API are small JSON documents.
const BODY_LIMIT = 64 * 1024;

// Codes of the error format for client errors Fastify raises itself.
const CLIENT_ERROR_CODES: Record<number, string> = {
  400: "validation_error",
  413: "body_too_large",
  415: "unsupported_media_type",
};

/** Builds the HTTP server of the service without listening. */
export async function buildServer(
  options: BuildServerOptions,
): Promise<FastifyInstance> {
  const { db, webRoot } = options;
  const app = Fastify({
    bodyLimit: BODY_LIMIT,
    // Strict input: no type coercion; unknown properties stay and are
    // refused by schemas with `additionalProperties: false`.
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
  });

  app.setErrorHandler((error: FastifyError | AccountError, request, reply) => {
    if (error instanceof AccountError) {
      return reply
        .code(error.status)
        .send(errorBody(error.code, error.message));
    }
    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      const code = CLIENT_ERROR_CODES[status] ?? "bad_request";
      return reply.code(status).send(errorBody(code, error.message));
    }
    request.log.error(error);
    return reply
      .code(500)
      .send(errorBody("internal_error", "Internal error of the service"));
  });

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
    return reply
      .code(404)
      .send(errorBody("not_found", `No resource at ${path}`));
  });

  return app;
}

function errorBody(
  code: string,
  message: string,
): { error: { code: string; message: string } } {
  return { error: { code, message } };
}

// Paths the web interface routes in the browser: everything that is not
// the API, the health request or a file.
function servesWebInterface(path: string): boolean {
  if (path === "/api/v1" || path.startsWith("/api/v1/")) return false;
  if (path === "/healthz") return false;
  const lastSegment = path.slice(path.lastIndexOf("/") + 1);
  return !lastSegment.includes(".");
}
