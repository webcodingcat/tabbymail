# Developer guide

How the code is organised, how its parts talk to each other and how it is
tested. Setup and the build commands are in the [README](../../README.md);
the rules for changes are in [CONTRIBUTING.md](../../CONTRIBUTING.md).

## Packages

All packages live in one pnpm workspace under `packages/`. Libraries are
written in TypeScript and export their build output from `dist/`.

| Package                 | What it holds                                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@tabbymail/core`       | Key derivation: Argon2id (`deriveMaster`) and the split into authentication key, key-encryption key and offline seed (`splitMaster`). Runs in the browser, Node and Electron. |
| `@tabbymail/engine-api` | Types only: the protocol between an interface and the mail engine.                                                                                                            |
| `@tabbymail/engine`     | The mail engine: `createEngine(platform)` answers protocol requests.                                                                                                          |
| `@tabbymail/ui`         | The React interface of the app: `<App engine={connection} />`.                                                                                                                |
| `@tabbymail/service`    | The central service (Fastify, SQLite through Kysely) and its program `tabbymail`.                                                                                             |
| `@tabbymail/web`        | The web interface the service delivers (React, built with Vite).                                                                                                              |
| `@tabbymail/desktop`    | The Electron shell and its installers.                                                                                                                                        |
| `@tabbymail/testkit`    | Shared test helpers.                                                                                                                                                          |

Dependencies point one way: `engine` uses `engine-api`; `ui` uses
`engine-api`; `desktop` puts `engine` and `ui` together; `web` uses `core`;
`service` uses none of the client packages, only the built files of `web`.

The service, its configuration and its program are described for
operators in the [operation guide](../operations/installation.md).

## Engine protocol

The interface never calls the engine directly; it sends messages:

- request `{ id, method, params }`
- response `{ id, result }` or `{ id, error: { code, message } }`
- event `{ event, data }`

All values are JSON-compatible; binary content goes as `Uint8Array` by
copy, never in a transfer list (on an Electron port a transferred buffer
arrives as `null`).

The methods and their types are the interface `Methods` in
`packages/engine-api/src/index.ts`. Currently there is one:

| Method         | Params           | Result                                                                                 |
| -------------- | ---------------- | -------------------------------------------------------------------------------------- |
| `system.check` | `{ serviceUrl }` | `{ engineVersion, service }`; `service` is the parsed `/healthz` answer or `{ error }` |

An unknown method is answered with the error code `unknown_method`.

To add a method, add its entry to `Methods` in `engine-api`, handle it in
`createEngine` in `packages/engine/src/engine.ts`, and call it from the
interface with `engine.request("<method>", params)`.

### Transport in the desktop app

The protocol does not depend on its transport. In the desktop app:

1. The main process (`packages/desktop/src/main.ts`) starts the engine in
   an Electron utility process (`src/utility.ts`) and opens the window,
   sandboxed with context isolation and no Node access. The window loads
   its files from the `app://` protocol, which serves only the renderer
   folder.
2. After each page load main creates a `MessageChannelMain` and hands one
   end to the engine and the other to the window.
3. The preload (`src/preload.cts`) passes the port on to the page; the
   page (`renderer/main.tsx`) accepts it only from its own window and
   builds the `EngineConnection` that `<App>` uses.

`TABBYMAIL_APP_DATA_DIR` sets the app's data folder; separate folders let
several app instances run side by side, which the end-to-end tests use.

## Build

`pnpm build` runs `tsc -b` over the workspace, then each package's
`bundle` script: Vite builds the web interface and the app window,
esbuild bundles the Electron main process, the engine process and the
preload into `packages/desktop/build/`.

Run the app from the build:

```sh
pnpm --filter @tabbymail/desktop start
```

Build the installer of your system (into `packages/desktop/release/`):

```sh
pnpm --filter @tabbymail/desktop dist
```

This gives an unsigned per-user NSIS installer on Windows
(`Tabbymail-<version>-x64.exe`), a dmg on macOS and an AppImage on Linux.

## Tests

| Kind        | Command         | Where                               |
| ----------- | --------------- | ----------------------------------- |
| Fast (unit) | `pnpm test`     | `packages/*/test/*.test.ts`, Vitest |
| End-to-end  | `pnpm test:e2e` | `e2e/*.spec.ts`, Playwright         |

The end-to-end tests install the app from the installer in
`packages/desktop/release/`, so run `pnpm build` and
`pnpm --filter @tabbymail/desktop dist` before them. On Linux they need a
display (`xvfb-run pnpm test:e2e`).

The documentation is checked by fast tests in
`packages/testkit/test/docs.test.ts`: every command and option of the
server program must appear in `docs/operations/commands.md`, every
variable the service reads in `docs/operations/configuration.md` (and no
other), and every relative link must resolve.

### Testkit

`@tabbymail/testkit` holds the helpers the tests share; use them instead
of writing your own:

| Helper                   | What it does                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| `tempDir(prefix)`        | A temporary folder; `remove()` retries until a deadline                                          |
| `startService(options)`  | Starts the built service on a temporary data folder and a free local port; gives `url`, `stop()` |
| `startMailServer(users)` | A local IMAP and SMTP test mail server with the given users                                      |
| `installApp()`           | Installs the app from this system's installer into a temporary folder                            |
| `launchApp(app, name)`   | Starts an installed app with its own data folder; gives the Playwright window                    |

### CI

`.github/workflows/ci.yml` runs lint, type check, fast tests and build on
Linux, and builds the installer and runs the end-to-end tests on Windows,
Linux and macOS.
