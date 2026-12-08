# Tabbymail

Tabbymail is a self-hosted, open-source mail system: a central service keeps
accounts, devices and end-to-end encrypted sync data, and a desktop app for
Windows, Linux and macOS reads and writes mail. The service never sees a
password, a key or a mail.

The project is in development; nothing is released yet.

## Prerequisites and setup

You need:

- Git
- Node.js 24 (the line Electron 45 bundles; Node 26 is not supported yet).
  On Windows, [nvm-windows](https://github.com/coreybutler/nvm-windows)
  makes switching easy: `nvm install 24` and `nvm use 24`.
- pnpm 12: `npm install -g pnpm@12`
- Docker Engine 29 (Docker Desktop on Windows and macOS), only to build and
  run the container image
- On Linux: a display for the app tests (`xvfb-run` works) and a keyring
  service (libsecret)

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

## Structure

All packages live in one pnpm workspace under `packages/`: `core`,
`engine-api`, `engine`, `ui`, `service`, `web`, `desktop` and `testkit`.

## Licence

AGPL-3.0-only, see [LICENSE](LICENSE).
