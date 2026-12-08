import { isIP } from "node:net";

export const CONFIG_VARIABLES = [
  "TABBYMAIL_DATA_DIR",
  "TABBYMAIL_BASE_URL",
  "TABBYMAIL_LISTEN",
  "TABBYMAIL_SMTP_HOST",
  "TABBYMAIL_SMTP_PORT",
  "TABBYMAIL_SMTP_SECURITY",
  "TABBYMAIL_SMTP_USER",
  "TABBYMAIL_SMTP_PASSWORD",
  "TABBYMAIL_MAIL_FROM",
  "TABBYMAIL_SECRET_KEY",
  "TABBYMAIL_TRUSTED_PROXIES",
] as const;

export type SmtpSecurity = "starttls" | "tls" | "none";

export interface SmtpConfig {
  host: string;
  port: number;
  security: SmtpSecurity;
  user?: string;
  password?: string;
}

export interface ServiceConfig {
  dataDir: string;
  baseUrl: URL;
  listen: { host: string; port: number };
  /** Absent when TABBYMAIL_SMTP_HOST is empty: no mail is sent. */
  smtp?: SmtpConfig;
  /** Sender of the service's mails; set whenever `smtp` is. */
  mailFrom?: string;
  /** From TABBYMAIL_SECRET_KEY; absent: the key file in the data folder. */
  secretKey?: Uint8Array;
  /** Addresses or CIDR ranges of reverse proxies trusted for X-Forwarded-For. */
  trustedProxies: string[];
}

export class ConfigError extends Error {
  override name = "ConfigError";
}

const DEFAULT_DATA_DIR = "/data";
const DEFAULT_LISTEN = "0.0.0.0:8080";
const SMTP_SECURITIES: readonly SmtpSecurity[] = ["starttls", "tls", "none"];
const DEFAULT_SMTP_PORTS: Record<SmtpSecurity, number> = {
  starttls: 587,
  tls: 465,
  none: 25,
};
const SECRET_KEY_BYTES = 32;

/** Reads the service configuration; only the names in CONFIG_VARIABLES. */
export function readConfig(
  env: Record<string, string | undefined>,
): ServiceConfig {
  const config: ServiceConfig = {
    dataDir: env.TABBYMAIL_DATA_DIR || DEFAULT_DATA_DIR,
    baseUrl: parseBaseUrl(env.TABBYMAIL_BASE_URL),
    listen: parseListen(env.TABBYMAIL_LISTEN || DEFAULT_LISTEN),
    trustedProxies: parseTrustedProxies(env.TABBYMAIL_TRUSTED_PROXIES),
  };
  const smtp = parseSmtp(env);
  if (smtp) {
    config.smtp = smtp;
    config.mailFrom = parseMailFrom(env.TABBYMAIL_MAIL_FROM);
  }
  if (env.TABBYMAIL_SECRET_KEY) {
    config.secretKey = parseSecretKey(
      env.TABBYMAIL_SECRET_KEY,
      "TABBYMAIL_SECRET_KEY",
    );
  }
  return config;
}

function parseBaseUrl(value: string | undefined): URL {
  if (!value) {
    throw new ConfigError(
      "TABBYMAIL_BASE_URL is required, for example https://mail.example.org",
    );
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError(`TABBYMAIL_BASE_URL is not a valid URL: ${value}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ConfigError(
      `TABBYMAIL_BASE_URL must start with http:// or https://: ${value}`,
    );
  }
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new ConfigError(
      `TABBYMAIL_BASE_URL must be the root of an address, without a path: ${value}`,
    );
  }
  return url;
}

function parseListen(value: string): { host: string; port: number } {
  const colon = value.lastIndexOf(":");
  const host = value.slice(0, colon).replace(/^\[(.*)\]$/, "$1");
  const portText = value.slice(colon + 1);
  const port = Number(portText);
  if (colon <= 0 || !host || !/^\d+$/.test(portText) || port > 65535) {
    throw new ConfigError(
      `TABBYMAIL_LISTEN must be <host>:<port>, for example 0.0.0.0:8080: ${value}`,
    );
  }
  return { host, port };
}

function parseSmtp(
  env: Record<string, string | undefined>,
): SmtpConfig | undefined {
  const host = env.TABBYMAIL_SMTP_HOST?.trim();
  if (!host) return undefined;
  const securityText = env.TABBYMAIL_SMTP_SECURITY || "starttls";
  const security = SMTP_SECURITIES.find((known) => known === securityText);
  if (!security) {
    throw new ConfigError(
      `TABBYMAIL_SMTP_SECURITY must be starttls, tls or none: ${securityText}`,
    );
  }
  const portText = env.TABBYMAIL_SMTP_PORT;
  let port = DEFAULT_SMTP_PORTS[security];
  if (portText) {
    port = Number(portText);
    if (!/^\d+$/.test(portText) || port < 1 || port > 65535) {
      throw new ConfigError(
        `TABBYMAIL_SMTP_PORT must be a port number from 1 to 65535: ${portText}`,
      );
    }
  }
  const smtp: SmtpConfig = { host, port, security };
  if (env.TABBYMAIL_SMTP_USER) {
    smtp.user = env.TABBYMAIL_SMTP_USER;
    smtp.password = env.TABBYMAIL_SMTP_PASSWORD ?? "";
  }
  return smtp;
}

function parseMailFrom(value: string | undefined): string {
  const from = value?.trim();
  if (!from) {
    throw new ConfigError(
      "TABBYMAIL_MAIL_FROM is required when TABBYMAIL_SMTP_HOST is set, for example Tabbymail <tabbymail@example.org>",
    );
  }
  if (!/[^\s@<>]+@[^\s@<>]+/.test(from)) {
    throw new ConfigError(
      `TABBYMAIL_MAIL_FROM must contain a mail address: ${from}`,
    );
  }
  return from;
}

/** Decodes a server secret key given as Base64; `source` names it in errors. */
export function parseSecretKey(value: string, source: string): Uint8Array {
  const text = value.trim();
  const bytes = Buffer.from(text, "base64");
  if (
    !/^[A-Za-z0-9+/]+={0,2}$/.test(text) ||
    bytes.length !== SECRET_KEY_BYTES
  ) {
    throw new ConfigError(
      `${source} must be ${SECRET_KEY_BYTES} bytes in Base64, for example the output of: openssl rand -base64 32`,
    );
  }
  return new Uint8Array(bytes);
}

function parseTrustedProxies(value: string | undefined): string[] {
  if (!value?.trim()) return [];
  return value.split(",").map((entry) => {
    const text = entry.trim();
    const slash = text.indexOf("/");
    const address = slash < 0 ? text : text.slice(0, slash);
    const version = isIP(address);
    const prefixText = slash < 0 ? undefined : text.slice(slash + 1);
    const prefixValid =
      prefixText === undefined ||
      (/^\d+$/.test(prefixText) &&
        Number(prefixText) <= (version === 6 ? 128 : 32));
    if (version === 0 || !prefixValid) {
      throw new ConfigError(
        `TABBYMAIL_TRUSTED_PROXIES must be a comma-separated list of addresses or CIDR ranges, for example 127.0.0.1,10.0.0.0/8: ${text}`,
      );
    }
    return text;
  });
}
