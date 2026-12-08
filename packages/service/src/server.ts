import fastifyCookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { sql, type Kysely } from "kysely";
import type { ServiceConfig } from "./config.js";
import type { DatabaseSchema } from "./db.js";
import { createAccountSecurity } from "./account-security.js";
import { createAddressChanges } from "./address-changes.js";
import { createAdministration } from "./administration.js";
import { createDevices } from "./devices.js";
import { createEventHub } from "./events.js";
import { createInvitations } from "./invitations.js";
import { createNotifier } from "./notifications.js";
import { createPasswordResets } from "./password-reset.js";
import { SignInLimits } from "./rate-limit.js";
import { adminRoutes } from "./routes/admin.js";
import { authRoutes } from "./routes/auth.js";
import { contactAddressRoutes } from "./routes/contact-address.js";
import { deviceRoutes } from "./routes/devices.js";
import { invitationRoutes } from "./routes/invitations.js";
import { meRoutes } from "./routes/me.js";
import { passwordResetRoutes } from "./routes/password-reset.js";
import { syncRoutes } from "./routes/sync.js";
import { createSecondFactor } from "./second-factor.js";
import { createSessionStore } from "./sessions.js";
import { createSync } from "./sync.js";
import { AccountError, systemClock, type Clock, type Mailer } from "./types.js";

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
  /** Interval of the event stream heartbeat; 25 s when absent. */
  heartbeatMs?: number;
}

const HEARTBEAT_MS = 25_000;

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
  const { config, db, webRoot } = options;
  const clock = options.clock ?? systemClock;
  const app = Fastify({
    bodyLimit: BODY_LIMIT,
    // X-Forwarded-For counts only from the configured reverse proxies (a
    // configuration built in code may leave the list out).
    trustProxy:
      (config.trustedProxies ?? []).length > 0 ? config.trustedProxies : false,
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

  await app.register(fastifyCookie);
  app.decorateRequest("session", null);
  app.decorateRequest("device", null);

  const sessions = createSessionStore({ db, clock });
  const invitations = createInvitations({
    db,
    mailer: options.mailer ?? null,
    baseUrl: config.baseUrl,
    clock,
  });
  // Web sign-in and device registration count against the same limits.
  const limits = new SignInLimits(clock);
  const secondFactor = createSecondFactor({
    db,
    secretKey: options.secretKey,
    clock,
    host: config.baseUrl.hostname,
  });
  const notifier = createNotifier({
    db,
    mailer: options.mailer ?? null,
    clock,
    log: (code) => {
      app.log.warn({ code }, "notification mail not sent");
    },
  });
  const devices = createDevices({
    db,
    clock,
    limits,
    secondFactor,
    notifier,
  });
  const events = createEventHub({
    db,
    clock,
    heartbeatMs: options.heartbeatMs ?? HEARTBEAT_MS,
  });
  // Open streams would keep close() waiting.
  app.addHook("preClose", async () => {
    events.closeAll();
  });
  await app.register(
    async (api) => {
      await api.register(
        authRoutes({
          db,
          sessions,
          limits,
          secondFactor,
          notifier,
          secretKey: options.secretKey,
          secureCookie: config.baseUrl.protocol === "https:",
        }),
      );
      await api.register(invitationRoutes(invitations));
      await api.register(
        passwordResetRoutes(
          createPasswordResets({
            db,
            mailer: options.mailer ?? null,
            baseUrl: config.baseUrl,
            clock,
            sessions,
            secondFactor,
            notifier,
            events,
            log: (code) => {
              app.log.warn({ code }, "reset mail not sent");
            },
          }),
        ),
      );
      await api.register(deviceRoutes({ db, clock, devices }));
      await api.register(
        syncRoutes({ db, clock, sync: createSync({ db }), events }),
      );
      await api.register(
        meRoutes({
          db,
          sessions,
          devices,
          events,
          secondFactor,
          security: createAccountSecurity({
            db,
            sessions,
            limits,
            secondFactor,
            notifier,
          }),
        }),
      );
      await api.register(
        contactAddressRoutes({
          sessions,
          changes: createAddressChanges({
            db,
            mailer: options.mailer ?? null,
            baseUrl: config.baseUrl,
            clock,
            notifier,
            log: (code) => {
              app.log.warn({ code }, "address confirmation mail not sent");
            },
          }),
        }),
      );
      await api.register(
        adminRoutes({
          db,
          sessions,
          administration: createAdministration({ db, sessions, events }),
          invitations,
        }),
      );
    },
    { prefix: "/api/v1" },
  );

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
