import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import type { Language } from "@tabbymail/core/api-types";
import type { Kysely } from "kysely";
import { createAdministration } from "./administration.js";
import { COMMANDS, programHelp } from "./commands.js";
import { ConfigError, readConfig, type ServiceConfig } from "./config.js";
import { migrate, openDatabase, type DatabaseSchema } from "./db.js";
import { createInvitations } from "./invitations.js";
import { createMailer } from "./mail.js";
import { loadSecretKey } from "./secret.js";
import { buildServer } from "./server.js";
import { createSessionStore } from "./sessions.js";
import { AccountError, systemClock, type Mailer } from "./types.js";

export interface ProgramIo {
  env: Record<string, string | undefined>;
  stdout(text: string): void;
  stderr(text: string): void;
}

const LANGUAGES: readonly Language[] = ["de", "en"];

/**
 * The program `tabbymail`: runs one command and resolves with its exit
 * code; `serve` resolves only when the process is told to stop.
 */
export async function runProgram(
  args: string[],
  io: ProgramIo,
): Promise<number> {
  try {
    return await run(args, io);
  } catch (error) {
    if (
      error instanceof ConfigError ||
      error instanceof AccountError ||
      error instanceof TypeError
    ) {
      io.stderr(`${error.message}\n`);
    } else {
      io.stderr(
        `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
      );
    }
    return 1;
  }
}

async function run(args: string[], io: ProgramIo): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    options: {
      help: { type: "boolean" },
      language: { type: "string" },
      yes: { type: "boolean" },
    },
    allowPositionals: true,
  });
  if (values.help) {
    io.stdout(programHelp());
    return 0;
  }
  const [name, ...rest] = positionals;
  const command = COMMANDS.find((known) => known.name === name);
  const expected = command?.usage.match(/<[^>]+>/g)?.length ?? 0;
  if (!command || rest.length !== expected) {
    io.stderr(`Unknown command: ${positionals.join(" ")}\n\n`);
    io.stderr(programHelp());
    return 1;
  }
  for (const option of ["language", "yes"] as const) {
    if (
      values[option] !== undefined &&
      !command.options.includes(`--${option}`)
    ) {
      io.stderr(`${command.name} has no option --${option}\n`);
      return 1;
    }
  }

  const config = readConfig(io.env);
  if (command.name === "serve") return serve(config, io);

  const language = values.language ?? "en";
  if (!LANGUAGES.includes(language as Language)) {
    io.stderr(`--language must be de or en: ${language}\n`);
    return 1;
  }
  const db = await openData(config);
  try {
    return await administer(
      {
        name: command.name,
        args: rest,
        language: language as Language,
        yes: values.yes === true,
      },
      config,
      db,
      io,
    );
  } finally {
    await db.destroy();
  }
}

async function openData(
  config: ServiceConfig,
): Promise<Kysely<DatabaseSchema>> {
  mkdirSync(config.dataDir, { recursive: true });
  const db = openDatabase(join(config.dataDir, "tabbymail.db"));
  try {
    await migrate(db);
  } catch (error) {
    await db.destroy();
    throw error;
  }
  return db;
}

function mailerOf(config: ServiceConfig): Mailer | null {
  return config.smtp && config.mailFrom
    ? createMailer(config.smtp, config.mailFrom)
    : null;
}

async function serve(config: ServiceConfig, io: ProgramIo): Promise<number> {
  const db = await openData(config);
  const secretKey = await loadSecretKey(config);
  const mailer = mailerOf(config);
  if (!mailer) {
    io.stdout(
      "mail is off: TABBYMAIL_SMTP_HOST is empty, invitation links are only shown, not mailed\n",
    );
  }
  const app = await buildServer({
    config,
    db,
    secretKey,
    mailer,
    webRoot: webRoot(),
  });
  await app.listen({ host: config.listen.host, port: config.listen.port });

  const address = app.server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The server is not bound to a TCP address");
  }
  const host = address.address.includes(":")
    ? `[${address.address}]`
    : address.address;
  io.stdout(`listening on http://${host}:${address.port}\n`);

  await new Promise<void>((stopped) => {
    const stop = (): void => {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      stopped();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
  await app.close();
  await db.destroy();
  return 0;
}

// The built web interface of @tabbymail/web (its dist folder).
function webRoot(): string {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve("@tabbymail/web/package.json")), "dist");
}

interface Invocation {
  name: string;
  args: string[];
  language: Language;
  yes: boolean;
}

// The administrator commands act on the database directly; they are not
// bound by the last-administrator check of the web routes.
async function administer(
  invocation: Invocation,
  config: ServiceConfig,
  db: Kysely<DatabaseSchema>,
  io: ProgramIo,
): Promise<number> {
  const { name, args } = invocation;
  const sessions = createSessionStore({ db, clock: systemClock });
  const administration = createAdministration({ db, sessions });

  if (name === "create-admin" || name === "invite") {
    const [username = "", contactAddress = ""] = args;
    const invitations = createInvitations({
      db,
      mailer: mailerOf(config),
      baseUrl: config.baseUrl,
      clock: systemClock,
    });
    const { link, mailSent } = await invitations.invite({
      username,
      contactAddress,
      language: invocation.language,
      isAdmin: name === "create-admin",
    });
    io.stdout(
      `Invitation for ${username.toLowerCase()} created, valid for 7 days:\n${link}\n`,
    );
    io.stdout(
      mailSent
        ? `The link was mailed to ${contactAddress.trim()}.\n`
        : config.smtp
          ? "The mail could not be sent; pass the link on yourself.\n"
          : "Mail is not configured; pass the link on yourself.\n",
    );
    return 0;
  }

  if (name === "accounts") {
    const accounts = await administration.list();
    if (accounts.length === 0) {
      io.stdout("No accounts.\n");
      return 0;
    }
    const rows = [
      ["USER", "STATE", "RIGHT", "CONTACT ADDRESS"],
      ...accounts.map((account) => [
        account.username,
        account.state,
        account.isAdmin ? "administrator" : "-",
        account.contactAddress,
      ]),
    ];
    const widths = [0, 1, 2].map((column) =>
      Math.max(...rows.map((row) => (row[column] ?? "").length)),
    );
    for (const row of rows) {
      io.stdout(
        `${row
          .map((cell, column) => cell.padEnd(widths[column] ?? 0))
          .join("  ")
          .trimEnd()}\n`,
      );
    }
    return 0;
  }

  const username = args[0] ?? "";
  const account = await administration.findByUsername(username);
  if (!account) {
    io.stderr(`No account with the user name ${username}\n`);
    return 1;
  }
  switch (name) {
    case "deactivate":
      if (account.state === "invited") {
        io.stderr(
          `${account.username} is only invited; nothing was changed. Withdraw the invitation with delete.\n`,
        );
        return 1;
      }
      await administration.deactivate(account.id);
      io.stdout(`${account.username} is deactivated; its sessions ended.\n`);
      return 0;
    case "reactivate":
      if (account.state !== "deactivated") {
        io.stderr(
          `${account.username} is not deactivated; nothing was changed.\n`,
        );
        return 1;
      }
      await administration.reactivate(account.id);
      io.stdout(`${account.username} is active again.\n`);
      return 0;
    case "grant-admin":
      await administration.grantAdmin(account.id);
      io.stdout(`${account.username} is an administrator.\n`);
      return 0;
    case "revoke-admin":
      await administration.revokeAdmin(account.id);
      io.stdout(`${account.username} is no longer an administrator.\n`);
      return 0;
    default: {
      // delete
      if (!invocation.yes) {
        io.stderr(
          account.state === "invited"
            ? `Deleting ${account.username} withdraws its invitation; the link stops working.\n`
            : `Deleting ${account.username} removes the account and all its data for good; it cannot sign in again.\n`,
        );
        io.stderr("Nothing was changed. Add --yes to delete.\n");
        return 1;
      }
      await administration.remove(account.id);
      io.stdout(`${account.username} is deleted.\n`);
      return 0;
    }
  }
}
