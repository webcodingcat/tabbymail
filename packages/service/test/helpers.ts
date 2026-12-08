// Shared helpers of the service tests: an in-process server on its own
// database, a test clock, a capturing SMTP server and accounts created
// through the invitation routes with fixed test bytes.
import { createHash, createHmac, randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import { join } from "node:path";
import type { Readable } from "node:stream";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import type { Kysely } from "kysely";
import { expect, onTestFinished } from "vitest";
import type {
  AcceptInvitationRequest,
  KdfWire,
  Language,
  PushItem,
  PutSyncItemsResponse,
  RegisterDeviceResponse,
} from "@tabbymail/core/api-types";
import {
  buildServer,
  createInvitations,
  createMailer,
  MailError,
  migrate,
  openDatabase,
  runProgram,
  type Clock,
  type DatabaseSchema,
  type MailMessage,
  type Mailer,
  type ServiceConfig,
  type SmtpConfig,
} from "../src/index.ts";
import { waitFor, withDeadline } from "../../testkit/src/deadline.ts";
import { tempDir } from "../../testkit/src/temp.ts";

export { tempDir, type TempDir } from "../../testkit/src/temp.ts";

export const BASE_URL = "http://localhost:8080/";
export const MAIL_FROM = "Tabbymail <tabbymail@example.org>";
export const SESSION_COOKIE = "tabbymail_session";
export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

const SECRET_KEY = new Uint8Array(32).fill(7);
const DEFAULT_ADDRESS = "127.0.0.1";

// ---------------------------------------------------------------- clock

export interface TestClock extends Clock {
  advance(ms: number): void;
}

export function testClock(start = Date.UTC(2026, 11, 8, 12, 0, 0)): TestClock {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
  };
}

// ---------------------------------------------------------- test bytes

export function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

/** Deterministic bytes of the given length for a label. */
export function testBytes(label: string, length: number): Uint8Array {
  const out = new Uint8Array(length);
  let filled = 0;
  for (let round = 0; filled < length; round++) {
    const block = createHash("sha256").update(`${label}/${round}`).digest();
    out.set(block.subarray(0, length - filled), filled);
    filled += block.length;
  }
  return out;
}

/** The authKey the test user `name` signs in with (Base64url). */
export function authKeyFor(name: string): string {
  return base64url(testBytes(`auth-key:${name}`, 32));
}

/** An authKey that is not the one of `name`. */
export function wrongAuthKeyFor(name: string): string {
  return base64url(testBytes(`wrong-auth-key:${name}`, 32));
}

export function kdfFor(name: string): KdfWire {
  return {
    algorithm: "argon2id",
    memoryKiB: 65536,
    passes: 3,
    parallelism: 1,
    salt: base64url(testBytes(`salt:${name}`, 32)),
  };
}

/** The body a client sends to accept an invitation, with fixed test bytes. */
export function acceptBody(
  name: string,
  language: Language = "en",
): AcceptInvitationRequest {
  // A wrapped key: version 0x01 | nonce (24) | ciphertext (32) and tag (16).
  const wrapped = (label: string): string => wrappedTestKey(`${label}:${name}`);
  return {
    kdf: kdfFor(name),
    authKey: authKeyFor(name),
    wrappedAccountKey: wrapped("wrapped-account-key"),
    wrappedAccountKeyRecovery: wrapped("wrapped-account-key-recovery"),
    recoveryProof: recoveryProofFor(name),
    offlinePublicKey: base64url(testBytes(`offline-public:${name}`, 32)),
    sharingPublicKey: base64url(testBytes(`sharing-public:${name}`, 32)),
    wrappedSharingPrivateKey: wrapped("wrapped-sharing-private-key"),
    language,
  };
}

/** The proof of the recovery code of the test user `name` (Base64url). */
export function recoveryProofFor(name: string): string {
  return base64url(testBytes(`recovery-proof:${name}`, 32));
}

/** A recovery proof that is not the one of `name`. */
export function wrongRecoveryProofFor(name: string): string {
  return base64url(testBytes(`wrong-recovery-proof:${name}`, 32));
}

/** A wrapped key in the envelope format (0x01 | nonce | ciphertext | tag). */
function wrappedTestKey(label: string): string {
  const bytes = testBytes(label, 73);
  bytes[0] = 0x01;
  return base64url(bytes);
}

/**
 * The body of `PUT /me/password` from the test user `name` to the keys of
 * the test user `next` (so `authKeyFor(next)` signs in afterwards).
 */
export function passwordChangeBody(
  name: string,
  next: string,
): {
  authKey: string;
  newKdf: KdfWire;
  newAuthKey: string;
  wrappedAccountKey: string;
  offlinePublicKey: string;
} {
  return {
    authKey: authKeyFor(name),
    newKdf: kdfFor(next),
    newAuthKey: authKeyFor(next),
    wrappedAccountKey: wrappedTestKey(`wrapped-account-key:${next}`),
    offlinePublicKey: base64url(testBytes(`offline-public:${next}`, 32)),
  };
}

/**
 * The body of `PUT /me/recovery-code` of the test user `name` storing a new
 * recovery code whose proof is `recoveryProofFor(next)`.
 */
export function recoveryCodeBody(
  name: string,
  next: string,
): {
  authKey: string;
  wrappedAccountKeyRecovery: string;
  recoveryProof: string;
} {
  return {
    authKey: authKeyFor(name),
    wrappedAccountKeyRecovery: wrappedTestKey(
      `wrapped-account-key-recovery:${next}`,
    ),
    recoveryProof: recoveryProofFor(next),
  };
}

/** The token at the end of an invitation link `<base>/invite/<token>`. */
export function tokenOf(link: string): string {
  const segments = new URL(link).pathname.split("/");
  return segments[segments.length - 1] ?? "";
}

// ------------------------------------------------------------- errors

/** Checks status and the error format `{ error: { code, message } }`. */
export function expectError(
  response: LightMyRequestResponse,
  status: number,
  code: string,
): void {
  expect(
    { status: response.statusCode, body: response.json() },
    response.body,
  ).toEqual({
    status,
    body: { error: { code, message: expect.any(String) } },
  });
}

// -------------------------------------------------------- capture SMTP

export interface CapturedMail {
  /** Envelope sender. */
  from: string;
  /** Envelope recipients. */
  to: string[];
  /** The user name the client authenticated with; undefined without AUTH. */
  user: string | undefined;
  subject: string;
  /** Decoded plain text body. */
  text: string;
  /** Decoded HTML body, if the mail has one. */
  html: string | undefined;
  /** Header lines, names in lower case, encoded words decoded. */
  headers: Map<string, string>;
  raw: string;
}

export interface CaptureSmtp {
  /** Settings for the mailer: 127.0.0.1, plain connection. */
  config: SmtpConfig;
  messages: CapturedMail[];
  /** Waits until `count` mails have arrived (deadline 5 s by default). */
  waitForMail(count?: number, ms?: number): Promise<CapturedMail[]>;
  close(): Promise<void>;
}

/**
 * A capturing SMTP server on 127.0.0.1 without TLS. AUTH is offered but
 * optional; with `credentials` only those are accepted, and `config`
 * carries them. Closed after the test.
 */
export async function captureSmtp(credentials?: {
  user: string;
  password: string;
}): Promise<CaptureSmtp> {
  // Loaded here so that tests without mail do not depend on the package.
  const { SMTPServer } = await import("smtp-server");
  const messages: CapturedMail[] = [];
  const server = new SMTPServer({
    secure: false,
    disabledCommands: ["STARTTLS"],
    authOptional: true,
    allowInsecureAuth: true,
    logger: false,
    onAuth(auth, _session, callback) {
      if (
        credentials &&
        auth.username === credentials.user &&
        auth.password === credentials.password
      ) {
        callback(null, { user: auth.username });
      } else {
        callback(new Error("Invalid user name or password"));
      }
    },
    onData(stream, session, callback) {
      const chunks: Buffer[] = [];
      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf8");
        const parsed = parseMail(raw);
        const mailFrom = session.envelope.mailFrom;
        messages.push({
          from: mailFrom ? mailFrom.address : "",
          to: session.envelope.rcptTo.map((r) => r.address),
          user: typeof session.user === "string" ? session.user : undefined,
          subject: parsed.headers.get("subject") ?? "",
          text: parsed.text,
          html: parsed.html,
          headers: parsed.headers,
          raw,
        });
        callback();
      });
    },
  });
  await new Promise<void>((resolve, reject) => {
    server.server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.server.address() as AddressInfo).port;
  let closed = false;
  const close = async (): Promise<void> => {
    if (closed) return;
    closed = true;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };
  onTestFinished(close);
  return {
    config: {
      host: "127.0.0.1",
      port,
      security: "none",
      ...(credentials
        ? { user: credentials.user, password: credentials.password }
        : {}),
    },
    messages,
    async waitForMail(count = 1, ms = 5_000) {
      await waitFor(
        async () => messages.length >= count,
        ms,
        `${count} mail(s) did not arrive`,
      );
      return messages;
    },
    close,
  };
}

/** SMTP settings of a local port nothing listens on. */
export async function unreachableSmtp(): Promise<SmtpConfig> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const port = (probe.address() as AddressInfo).port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return { host: "127.0.0.1", port, security: "none" };
}

function decodeWords(value: string): string {
  return value
    .replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, "$1")
    .replace(
      /=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g,
      (_all, _charset: string, kind: string, text: string) =>
        kind.toUpperCase() === "B"
          ? Buffer.from(text, "base64").toString("utf8")
          : decodeQuotedPrintable(text.replace(/_/g, " ")),
    );
}

function decodeQuotedPrintable(text: string): string {
  const joined = text.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    const char = joined[i];
    const hex = joined.slice(i + 1, i + 3);
    if (char === "=" && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
    } else {
      bytes.push(...Buffer.from(char ?? "", "utf8"));
    }
  }
  return Buffer.from(bytes).toString("utf8");
}

interface ParsedPart {
  headers: Map<string, string>;
  text: string;
  html: string | undefined;
}

function parseMail(raw: string): ParsedPart {
  const split = raw.search(/\r?\n\r?\n/);
  const head = split < 0 ? raw : raw.slice(0, split);
  const body = split < 0 ? "" : raw.slice(split).replace(/^\r?\n\r?\n/, "");
  const headers = new Map<string, string>();
  for (const line of head.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const colon = line.indexOf(":");
    if (colon > 0) {
      headers.set(
        line.slice(0, colon).trim().toLowerCase(),
        decodeWords(line.slice(colon + 1).trim()),
      );
    }
  }
  const type = (headers.get("content-type") ?? "text/plain").toLowerCase();
  const boundary = /boundary="?([^";]+)"?/i.exec(
    headers.get("content-type") ?? "",
  )?.[1];
  if (type.startsWith("multipart/") && boundary) {
    let text = "";
    let html: string | undefined;
    const parts = body.split(`--${boundary}`).slice(1);
    for (const part of parts) {
      if (part.startsWith("--")) break;
      const parsed = parseMail(part.replace(/^\r?\n/, ""));
      text += parsed.text;
      if (parsed.html !== undefined) html = (html ?? "") + parsed.html;
    }
    return { headers, text, html };
  }
  const encoding = (
    headers.get("content-transfer-encoding") ?? "7bit"
  ).toLowerCase();
  const decoded =
    encoding === "quoted-printable"
      ? decodeQuotedPrintable(body)
      : encoding === "base64"
        ? Buffer.from(body.replace(/\s+/g, ""), "base64").toString("utf8")
        : body;
  return type.startsWith("text/html")
    ? { headers, text: "", html: decoded }
    : { headers, text: decoded, html: undefined };
}

// ------------------------------------------------------------- service

export interface Session {
  /** Value of the session cookie. */
  cookie: string;
  csrfToken: string;
}

/** What `login` and `signIn` send besides the user name and authKey. */
export interface LoginOptions {
  remoteAddress?: string;
  /** The code of the second factor. */
  totp?: string;
  /** The proof of the recovery code, instead of `totp`. */
  recoveryProof?: string;
}

function loginOptions(
  options: string | LoginOptions | undefined,
): LoginOptions {
  return typeof options === "string"
    ? { remoteAddress: options }
    : (options ?? {});
}

/** The session a successful `POST /auth/login` answer opened. */
export function sessionOf(response: LightMyRequestResponse): Session {
  expect(response.statusCode, response.body).toBe(200);
  const cookie = response.cookies.find((c) => c.name === SESSION_COOKIE);
  if (!cookie) throw new Error("login set no session cookie");
  return {
    cookie: cookie.value,
    csrfToken: (response.json() as { csrfToken: string }).csrfToken,
  };
}

export interface TestAccount {
  id: string;
  username: string;
  contactAddress: string;
  authKey: string;
}

export interface ApiRequest {
  method: "GET" | "POST" | "PUT" | "DELETE";
  /** Path below `/api/v1`, for example `/auth/login`. */
  path: string;
  body?: unknown;
  /** Sends the session cookie and, unless `csrf` is false, the CSRF header. */
  session?: Session;
  csrf?: boolean;
  remoteAddress?: string;
  headers?: Record<string, string>;
}

/** A request of a registered device; it sends the bearer, no session. */
export type DeviceRequest = Omit<ApiRequest, "session" | "csrf">;

export interface TestDevice {
  id: string;
  /** The value of the `Authorization` header: `Bearer <deviceId>.<credential>`. */
  bearer: string;
  credential: string;
  /** The device key sent at registration (Base64url). */
  deviceKey: string;
  /** The whole answer of `POST /devices`. */
  registration: RegisterDeviceResponse;
}

/** The body of `POST /devices` for the test user `name`. */
export function registerDeviceBody(
  name: string,
  options: { kind?: string; deviceName?: string; deviceKey?: string } = {},
): {
  username: string;
  authKey: string;
  kind: string;
  name: string;
  deviceKey: string;
} {
  return {
    username: name,
    authKey: authKeyFor(name),
    kind: options.kind ?? "desktop",
    name: options.deviceName ?? `${name}'s computer`,
    deviceKey:
      options.deviceKey ?? base64url(testBytes(`device-key:${name}`, 32)),
  };
}

export interface TestService {
  server: FastifyInstance;
  db: Kysely<DatabaseSchema>;
  clock: TestClock;
  config: ServiceConfig;
  mailer: Mailer | null;
  /** A request to the API under `/api/v1`. */
  api(request: ApiRequest): Promise<LightMyRequestResponse>;
  /** Creates an invitation directly in the service, as the commands do. */
  invite(
    username: string,
    options?: {
      admin?: boolean;
      language?: Language;
      contactAddress?: string;
    },
  ): Promise<{
    accountId: string;
    link: string;
    token: string;
    mailSent: boolean;
  }>;
  /** Invites `name` and accepts through `POST /invitations/:token/accept`. */
  activeAccount(
    name: string,
    options?: { admin?: boolean; language?: Language; contactAddress?: string },
  ): Promise<TestAccount>;
  /** `POST /auth/login`, the raw answer; a string is the remote address. */
  login(
    username: string,
    authKey: string,
    options?: string | LoginOptions,
  ): Promise<LightMyRequestResponse>;
  /** Signs in an account of `activeAccount`; fails the test unless 200. */
  signIn(name: string, options?: string | LoginOptions): Promise<Session>;
  /**
   * Registers a device of an account of `activeAccount` through
   * `POST /devices` with its test authKey; fails the test unless 2xx.
   * Kind `desktop` and a name of its own unless given.
   */
  registerDevice(
    name: string,
    options?: { kind?: string; deviceName?: string; totp?: string },
  ): Promise<TestDevice>;
  /** A request to the API under `/api/v1` as the device with this bearer. */
  deviceApi(
    bearer: string,
    request: DeviceRequest,
  ): Promise<LightMyRequestResponse>;
  /**
   * Listens on 127.0.0.1, on a free port unless `port` is given, and
   * returns the base URL (`http://127.0.0.1:<port>`) for real clients.
   */
  listen(port?: number): Promise<string>;
  close(): Promise<void>;
}

export interface TestServiceOptions {
  clock?: TestClock;
  /** A real mailer for these settings; absent: no mail is sent. */
  smtp?: SmtpConfig;
  /** Overrides the mailer built from `smtp`. */
  mailer?: Mailer | null;
  trustedProxies?: string[];
  /** Uses `<dataDir>/tabbymail.db` instead of an in-memory database. */
  dataDir?: string;
  baseUrl?: string;
  /** Interval of the event stream heartbeat; the server's default if absent. */
  heartbeatMs?: number;
}

/** Starts the server in-process; it is closed after the test. */
export async function startTestService(
  options: TestServiceOptions = {},
): Promise<TestService> {
  const clock = options.clock ?? testClock();
  const db = openDatabase(
    options.dataDir ? join(options.dataDir, "tabbymail.db") : ":memory:",
  );
  const open: { server?: Awaited<ReturnType<typeof buildServer>> } = {};
  let closed = false;
  const close = async (): Promise<void> => {
    if (closed) return;
    closed = true;
    await open.server?.close();
    await db.destroy();
  };
  onTestFinished(close);
  await migrate(db);
  const config: ServiceConfig = {
    dataDir: options.dataDir ?? "/data",
    baseUrl: new URL(options.baseUrl ?? BASE_URL),
    listen: { host: "127.0.0.1", port: 0 },
    trustedProxies: options.trustedProxies ?? [],
    ...(options.smtp ? { smtp: options.smtp, mailFrom: MAIL_FROM } : {}),
  };
  const mailer =
    options.mailer !== undefined
      ? options.mailer
      : options.smtp
        ? createMailer(options.smtp, MAIL_FROM)
        : null;
  const built = await buildServer({
    config,
    db,
    secretKey: SECRET_KEY,
    clock,
    mailer,
    ...(options.heartbeatMs === undefined
      ? {}
      : { heartbeatMs: options.heartbeatMs }),
  });
  open.server = built;
  const invitations = createInvitations({
    db,
    mailer,
    baseUrl: config.baseUrl,
    clock,
  });
  const accounts = new Map<string, TestAccount>();
  let devicesRegistered = 0;

  const api: TestService["api"] = (request) => {
    const headers: Record<string, string> = { ...request.headers };
    if (request.session && request.csrf !== false) {
      headers["x-csrf-token"] = request.session.csrfToken;
    }
    return built.inject({
      method: request.method,
      url: `/api/v1${request.path}`,
      headers,
      remoteAddress: request.remoteAddress ?? DEFAULT_ADDRESS,
      ...(request.session
        ? { cookies: { [SESSION_COOKIE]: request.session.cookie } }
        : {}),
      ...(request.body !== undefined
        ? { payload: request.body as Record<string, unknown> }
        : {}),
    });
  };

  const invite: TestService["invite"] = async (username, opts = {}) => {
    const result = await invitations.invite({
      username,
      contactAddress: opts.contactAddress ?? `${username}@example.org`,
      language: opts.language ?? "en",
      isAdmin: opts.admin ?? false,
    });
    return { ...result, token: tokenOf(result.link) };
  };

  const login: TestService["login"] = (username, authKey, options) => {
    const { remoteAddress, totp, recoveryProof } = loginOptions(options);
    return api({
      method: "POST",
      path: "/auth/login",
      body: {
        username,
        authKey,
        ...(totp === undefined ? {} : { totp }),
        ...(recoveryProof === undefined ? {} : { recoveryProof }),
      },
      ...(remoteAddress === undefined ? {} : { remoteAddress }),
    });
  };

  return {
    server: built,
    db,
    clock,
    config,
    mailer,
    api,
    invite,
    login,
    async activeAccount(name, opts = {}) {
      const contactAddress = opts.contactAddress ?? `${name}@example.org`;
      const { accountId, token } = await invite(name, {
        ...opts,
        contactAddress,
      });
      const response = await api({
        method: "POST",
        path: `/invitations/${token}/accept`,
        body: acceptBody(name, opts.language ?? "en"),
      });
      expect(response.statusCode, response.body).toBe(204);
      const account = {
        id: accountId,
        username: name,
        contactAddress,
        authKey: authKeyFor(name),
      };
      accounts.set(name, account);
      return account;
    },
    async signIn(name, options) {
      const account = accounts.get(name);
      if (!account) throw new Error(`${name} was not created by activeAccount`);
      return sessionOf(await login(name, account.authKey, options));
    },
    async registerDevice(name, opts = {}) {
      if (!accounts.has(name)) {
        throw new Error(`${name} was not created by activeAccount`);
      }
      devicesRegistered += 1;
      const deviceKey = base64url(
        testBytes(`device-key:${name}:${devicesRegistered}`, 32),
      );
      const response = await api({
        method: "POST",
        path: "/devices",
        body: {
          ...registerDeviceBody(name, {
            deviceName:
              opts.deviceName ?? `${name} device ${devicesRegistered}`,
            deviceKey,
            ...(opts.kind === undefined ? {} : { kind: opts.kind }),
          }),
          ...(opts.totp === undefined ? {} : { totp: opts.totp }),
        },
      });
      expect(response.statusCode, response.body).toBeGreaterThanOrEqual(200);
      expect(response.statusCode, response.body).toBeLessThan(300);
      const registration = response.json() as RegisterDeviceResponse;
      return {
        id: registration.deviceId,
        bearer: `Bearer ${registration.deviceId}.${registration.credential}`,
        credential: registration.credential,
        deviceKey,
        registration,
      };
    },
    deviceApi(bearer, request) {
      return api({
        ...request,
        headers: { ...request.headers, authorization: bearer },
      });
    },
    async listen(port = 0) {
      await built.listen({ host: "127.0.0.1", port });
      const address = built.server.address() as AddressInfo;
      return `http://127.0.0.1:${address.port}`;
    },
    close,
  };
}

// ---------------------------------------------------------- sync entries

/** Envelope test bytes (Base64url); not real encryption. */
export function envelope(label: string, size = 96): string {
  return base64url(testBytes(`envelope:${label}`, size));
}

/** An entry of `device`'s key generation with a random id and envelope. */
export function item(
  device: TestDevice,
  fields: Partial<PushItem> & { collection?: string } = {},
): PushItem {
  return {
    id: randomUUID(),
    collection: "mailbox",
    deleted: false,
    keyGeneration: device.registration.keys.keyGeneration,
    envelope: envelope(randomUUID()),
    ...fields,
  };
}

/** `PUT /sync/items` as `device`, the raw answer. */
export function push(
  service: TestService,
  device: TestDevice,
  items: PushItem[],
): Promise<LightMyRequestResponse> {
  return service.deviceApi(device.bearer, {
    method: "PUT",
    path: "/sync/items",
    body: { items },
  });
}

/** Pushes and returns the new revision; fails the test unless 200. */
export async function pushOk(
  service: TestService,
  device: TestDevice,
  items: PushItem[],
): Promise<number> {
  const response = await push(service, device, items);
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as PutSyncItemsResponse).revision;
}

// ------------------------------------------------------ server commands

export interface ProgramResult {
  code: number;
  stdout: string;
  stderr: string;
}

/**
 * A service on a database file in a fresh data folder, and `run` for the
 * server commands to share it. Both are removed after the test.
 */
export async function serviceWithDataDir(
  options: Omit<TestServiceOptions, "dataDir"> = {},
): Promise<{
  service: TestService;
  run(args: string[]): Promise<ProgramResult>;
}> {
  const dir = await tempDir("tabbymail-commands-");
  const started: { service?: TestService } = {};
  onTestFinished(async () => {
    await started.service?.close();
    await dir.remove();
  });
  const service = await startTestService({ ...options, dataDir: dir.path });
  started.service = service;
  const env = {
    TABBYMAIL_DATA_DIR: dir.path,
    TABBYMAIL_BASE_URL: BASE_URL.replace(/\/$/, ""),
    TABBYMAIL_LISTEN: "127.0.0.1:0",
    TABBYMAIL_SECRET_KEY: Buffer.alloc(32, 7).toString("base64"),
  };
  return {
    service,
    async run(args) {
      let stdout = "";
      let stderr = "";
      const code = await runProgram(args, {
        env,
        stdout: (text) => {
          stdout += text;
        },
        stderr: (text) => {
          stderr += text;
        },
      });
      return { code, stdout, stderr };
    },
  };
}

// --------------------------------------------------------- memory mailer

export interface MemoryMailer extends Mailer {
  /** Every message handed over, in order. */
  messages: MailMessage[];
}

/** A mailer that keeps its messages; `failing` refuses each with a MailError. */
export function memoryMailer(
  options: { failing?: boolean } = {},
): MemoryMailer {
  const messages: MailMessage[] = [];
  return {
    messages,
    send(message) {
      if (options.failing) {
        return Promise.reject(new MailError("ECONNECTION"));
      }
      messages.push(message);
      return Promise.resolve();
    },
  };
}

// --------------------------------------------------------- second factor

export const TOTP_STEP_MS = 30_000;

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** The raw bytes of a Base32 TOTP secret. */
export function totpSecretBytes(secret: string): Uint8Array {
  const out: number[] = [];
  let value = 0;
  let bits = 0;
  for (const char of secret.replace(/=+$/, "").toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error(`not Base32: ${secret}`);
    value = ((value << 5) | index) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Uint8Array.from(out);
}

/**
 * The 6-digit code (rfc6238, SHA-1, 30 s) of a Base32 secret at
 * `clock.now()`, `stepOffset` steps before or after.
 */
export function totpCode(secret: string, clock: Clock, stepOffset = 0): string {
  const counter = Math.floor(clock.now() / TOTP_STEP_MS) + stepOffset;
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac("sha1", totpSecretBytes(secret))
    .update(message)
    .digest();
  const offset = (mac[mac.length - 1] ?? 0) & 0x0f;
  const binary = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1_000_000).padStart(6, "0");
}

/** A 6-digit code that fits none of the steps around `clock.now()`. */
export function wrongTotpCode(secret: string, clock: Clock): string {
  const near = new Set(
    [-2, -1, 0, 1, 2].map((offset) => totpCode(secret, clock, offset)),
  );
  let candidate = Number(totpCode(secret, clock));
  do {
    candidate = (candidate + 500_001) % 1_000_000;
  } while (near.has(String(candidate).padStart(6, "0")));
  return String(candidate).padStart(6, "0");
}

/**
 * Switches the second factor on for the session's account
 * (`POST /me/totp/start` and `confirm` with the current code) and returns
 * the Base32 secret. Advances the clock by one step afterwards, so the next
 * code is a fresh one.
 */
export async function enableSecondFactor(
  service: TestService,
  session: Session,
): Promise<string> {
  const start = await service.api({
    method: "POST",
    path: "/me/totp/start",
    session,
  });
  expect(start.statusCode, start.body).toBe(200);
  const { secret } = start.json() as { secret: string };
  const confirm = await service.api({
    method: "POST",
    path: "/me/totp/confirm",
    session,
    body: { code: totpCode(secret, service.clock) },
  });
  expect(confirm.statusCode, confirm.body).toBe(204);
  service.clock.advance(TOTP_STEP_MS);
  return secret;
}

// --------------------------------------------------------- password reset

/**
 * `POST /password-reset/request` for `name`; expects exactly one mail in
 * the service's memory mailer and returns the token of its `/reset/` link.
 */
export async function requestReset(
  service: TestService,
  name: string,
): Promise<string> {
  const mailer = service.mailer as Partial<MemoryMailer> | null;
  if (!mailer || !Array.isArray(mailer.messages)) {
    throw new Error("requestReset needs a service started with memoryMailer()");
  }
  const before = mailer.messages.length;
  const response = await service.api({
    method: "POST",
    path: "/password-reset/request",
    body: { username: name },
  });
  expect(response.statusCode, response.body).toBe(204);
  const sent = mailer.messages.slice(before);
  expect(sent).toHaveLength(1);
  const match = /\/reset\/([A-Za-z0-9_-]+)/.exec(sent[0]?.text ?? "");
  if (!match?.[1]) throw new Error("the reset mail holds no /reset/ link");
  return match[1];
}

/** The body of `POST /password-reset/:token/complete` to the keys of `next`. */
export function completeBody(
  name: string,
  next: string,
  mode: "keep" | "empty",
): Record<string, unknown> {
  const keys = acceptBody(next);
  return {
    mode,
    ...(mode === "keep" ? { recoveryProof: recoveryProofFor(name) } : {}),
    kdf: keys.kdf,
    authKey: keys.authKey,
    wrappedAccountKey: keys.wrappedAccountKey,
    wrappedAccountKeyRecovery: keys.wrappedAccountKeyRecovery,
    newRecoveryProof: recoveryProofFor(next),
    offlinePublicKey: keys.offlinePublicKey,
    ...(mode === "empty"
      ? {
          sharingPublicKey: keys.sharingPublicKey,
          wrappedSharingPrivateKey: keys.wrappedSharingPrivateKey,
        }
      : {}),
  };
}

// --------------------------------------------------------- event stream

export interface ParsedEvent {
  event: string;
  data: string;
}

/** An open `GET /sync/events` read through `inject` with `payloadAsStream`. */
export interface EventStream {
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

export async function openEvents(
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
