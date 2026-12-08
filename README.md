# Tabbymail

Tabbymail is a self-hosted, open-source mail system: a central service keeps
accounts, devices and end-to-end encrypted sync data, and a desktop app for
Windows, Linux and macOS reads and writes mail. The service never sees a
password, a key or a mail.

The project is in development; nothing is released yet. What exists so
far is a walking skeleton:

- the service program `tabbymail serve`, with its database, a health
  request and a placeholder web page that derives keys from a password;
- a desktop app with a placeholder window that asks the mail engine to
  check a service address, and its installers for Windows, Linux and macOS.

## Guides

- [Operation guide](docs/operations/installation.md): install, configure
  and run the service ([configuration](docs/operations/configuration.md),
  [commands](docs/operations/commands.md), [backup](docs/operations/backup.md),
  [update](docs/operations/update.md))
- [Developer guide](docs/dev/README.md): packages, engine protocol, tests
- [Contributing](CONTRIBUTING.md)

## Prerequisites and setup

You need:

- Git
- Node.js 24 (the line Electron 45 bundles; Node 26 is not supported yet).
  On Windows, [nvm-windows](https://github.com/coreybutler/nvm-windows)
  makes switching easy: `nvm install 24` and `nvm use 24`.
- pnpm 12: `npm install -g pnpm@12`
- On Linux: a display for the app tests (`xvfb-run` works)

No administrator rights and no C++ build chain are needed; the native
modules ship prebuilt binaries.

Set up a checkout:

```sh
pnpm install
pnpm exec playwright install chromium
cp .env.example .env   # only needed for the manual checks with a real SMTP server
```

## Development commands

| Command         | What it does                                         |
| --------------- | ---------------------------------------------------- |
| `pnpm build`    | Type checks and builds all packages (TypeScript 7)   |
| `pnpm lint`     | ESLint and the Prettier check                        |
| `pnpm format`   | Formats all files with Prettier                      |
| `pnpm test`     | Fast tests (Vitest)                                  |
| `pnpm test:e2e` | End-to-end tests with a real browser and app windows |

Run the fast tests of one package with `pnpm exec vitest run packages/<name>`
and select end-to-end tests by name with `pnpm test:e2e --grep <regexp>`.
The end-to-end tests install the app from its installer; build it first
(see below).

## Run it

After `pnpm build`, start the service with a data folder of your choice:

```sh
TABBYMAIL_BASE_URL=http://localhost:8080 TABBYMAIL_DATA_DIR=./data TABBYMAIL_LISTEN=127.0.0.1:8080 node packages/service/dist/cli.js serve
```

It prints `listening on http://127.0.0.1:8080`; open that address in a
browser for the web page, or ask `http://127.0.0.1:8080/healthz`.

Start the desktop app from the build (the first start downloads the
Electron binary):

```sh
pnpm --filter @tabbymail/desktop start
```

Enter the service address in **Service address** and press **Check**; the
window shows the engine version and the service's health answer.

Build the installer of your system into `packages/desktop/release/`:

```sh
pnpm --filter @tabbymail/desktop dist
```

## Structure

All packages live in one pnpm workspace under `packages/`: `core`,
`engine-api`, `engine`, `ui`, `service`, `web`, `desktop` and `testkit`.
The [developer guide](docs/dev/README.md) describes each.

## Licence

AGPL-3.0-only, see [LICENSE](LICENSE).
