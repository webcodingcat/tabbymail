#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { COMMANDS, programHelp } from "./commands.js";
import { ConfigError, readConfig } from "./config.js";
import { migrate, openDatabase } from "./db.js";
import { loadSecretKey } from "./secret.js";
import { buildServer } from "./server.js";

async function serve(): Promise<void> {
  const config = readConfig(process.env);
  mkdirSync(config.dataDir, { recursive: true });
  const db = openDatabase(join(config.dataDir, "tabbymail.db"));
  await migrate(db);
  const secretKey = await loadSecretKey(config);
  const app = await buildServer({ config, db, secretKey, webRoot: webRoot() });
  await app.listen({ host: config.listen.host, port: config.listen.port });

  const address = app.server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The server is not bound to a TCP address");
  }
  const host = address.address.includes(":")
    ? `[${address.address}]`
    : address.address;
  process.stdout.write(`listening on http://${host}:${address.port}\n`);

  const stop = (): void => {
    void app.close().then(() => db.destroy());
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

// The built web interface of @tabbymail/web (its dist folder).
function webRoot(): string {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve("@tabbymail/web/package.json")), "dist");
}

async function main(args: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    options: { help: { type: "boolean" } },
    allowPositionals: true,
  });
  const [command, ...rest] = positionals;
  if (values.help) {
    process.stdout.write(programHelp());
    return 0;
  }
  if (!COMMANDS.some((known) => known.name === command) || rest.length > 0) {
    process.stderr.write(`Unknown command: ${positionals.join(" ")}\n\n`);
    process.stderr.write(programHelp());
    return 1;
  }
  await serve();
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    if (code !== 0) process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(
      `${error instanceof ConfigError || error instanceof TypeError ? error.message : String(error instanceof Error ? (error.stack ?? error) : error)}\n`,
    );
    process.exitCode = 1;
  },
);
