# Tabbymail

Tabbymail is a self-hosted, open-source mail system: a central Tabbymail server keeps
accounts, devices and end-to-end encrypted sync data, and a desktop app for
Windows, Linux and macOS reads and writes mail. The Tabbymail server never sees a
password, a key or a mail.

The project is in development; nothing is released yet. What exists so
far:

- the service program `tabbymail`, with its database, a health request,
  accounts by invitation (mailed through your SMTP server or passed on by
  hand) and commands to manage them;
- at the service, devices and sync: a program registers as a device of an
  account, stores end-to-end encrypted entries and learns of changes from
  other devices at once over a live connection; the shared client for
  this is in the `core` package, while the desktop app does not use it
  yet;
- the web interface the service delivers: set up an invited account with a
  password and a recovery code, sign in, optionally with a second factor
  from an authenticator app, change the password, contact address and
  recovery code, reset a forgotten password through a mailed link, see
  your devices and remove one, and, for administrators, invite people and
  manage the accounts;
- a desktop app with a placeholder window that asks the mail engine to
  check the Tabbymail server at an address, and its installers for
  Windows, Linux and macOS;
- the shared building blocks of the interface (buttons, fields, dialogs,
  lists and more) in light and dark, with all texts in German and English;
- screen drafts: every planned view of the app and the web interface,
  filled with invented sample data, to look at in a browser. They show and
  send nothing and are not part of the app or the service.

## Guides

- User guide: [set up your account](docs/user/set-up-account.md) and sign
  in, [my account](docs/user/my-account.md),
  [forgot the password](docs/user/forgot-password.md),
  [remove a device](docs/user/remove-a-device.md),
  [administration](docs/user/administration.md)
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
| `pnpm drafts`   | Opens the screen drafts in the browser               |

Run the fast tests of one package with `pnpm exec vitest run packages/<name>`
and select end-to-end tests by name with `pnpm test:e2e --grep <regexp>`.
The end-to-end tests install the app from its installer; build it first
(see below).

## Run it

After `pnpm build`, start the service with a data folder of your choice:

```sh
TABBYMAIL_BASE_URL=http://localhost:8080 TABBYMAIL_DATA_DIR=./data TABBYMAIL_LISTEN=127.0.0.1:8080 node packages/service/dist/cli.js serve
```

It prints `listening on http://127.0.0.1:8080`; ask
`http://127.0.0.1:8080/healthz` to check it. Without an SMTP server it
also says that mail is off; invitation links are then printed only.

To try the web interface, invite yourself as administrator in a second
terminal with the same settings, open the printed link in a browser and
follow [Set up your account](docs/user/set-up-account.md):

```sh
TABBYMAIL_BASE_URL=http://localhost:8080 TABBYMAIL_DATA_DIR=./data node packages/service/dist/cli.js create-admin alice alice@example.org
```

Start the desktop app from the build (the first start downloads the
Electron binary):

```sh
pnpm --filter @tabbymail/desktop start
```

Enter the Tabbymail server's address in **Tabbymail server** and press **Check**;
the window shows the engine version and the Tabbymail server's health
answer, for example `Tabbymail server: ok, database: ok`.

The app window and the web page speak German when the system (app) or the
browser (web) is set to German, and English otherwise. The **Language**
field (**Sprache** in German) switches between "Deutsch" and "English"; the choice is remembered on
this computer or in this browser and no longer follows the system.

Build the installer of your system into `packages/desktop/release/`:

```sh
pnpm --filter @tabbymail/desktop dist
```

## Screen drafts

```sh
pnpm drafts
```

Vite serves the drafts, prints their local address and opens it in the
browser. A bar at the top, which is not part
of the product, picks the view and its state (for example empty, busy or
error), the language, light or dark, the window size for app views
(the minimum of 960 × 600 or large) and the page width for web views
(phone or desktop). Two extra sheets show every building block in all its
variants and the keyboard shortcuts. The address keeps the selection, for
example `#app-mail/empty`. Stop the server with Ctrl+C.

## Structure

All packages live in one pnpm workspace under `packages/`: `core`,
`engine-api`, `engine`, `ui`, `service`, `web`, `desktop` and `testkit`.
The [developer guide](docs/dev/README.md) describes each.

## Licence

AGPL-3.0-only, see [LICENSE](LICENSE).
