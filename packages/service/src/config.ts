export const CONFIG_VARIABLES = [
  "TABBYMAIL_DATA_DIR",
  "TABBYMAIL_BASE_URL",
  "TABBYMAIL_LISTEN",
] as const;

export interface ServiceConfig {
  dataDir: string;
  baseUrl: URL;
  listen: { host: string; port: number };
}

export class ConfigError extends Error {
  override name = "ConfigError";
}

const DEFAULT_DATA_DIR = "/data";
const DEFAULT_LISTEN = "0.0.0.0:8080";

/** Reads the service configuration; only the names in CONFIG_VARIABLES. */
export function readConfig(
  env: Record<string, string | undefined>,
): ServiceConfig {
  const dataDir = env.TABBYMAIL_DATA_DIR || DEFAULT_DATA_DIR;
  return {
    dataDir,
    baseUrl: parseBaseUrl(env.TABBYMAIL_BASE_URL),
    listen: parseListen(env.TABBYMAIL_LISTEN || DEFAULT_LISTEN),
  };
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
  if (
    colon <= 0 ||
    !host ||
    !/^\d+$/.test(portText) ||
    !Number.isInteger(port) ||
    port > 65535
  ) {
    throw new ConfigError(
      `TABBYMAIL_LISTEN must be <host>:<port>, for example 0.0.0.0:8080: ${value}`,
    );
  }
  return { host, port };
}
