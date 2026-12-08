# Developer guide

How the code is organised, how its parts talk to each other and how it is
tested. Setup and the build commands are in the [README](../../README.md);
the rules for changes are in [CONTRIBUTING.md](../../CONTRIBUTING.md).

## Packages

All packages live in one pnpm workspace under `packages/`. Libraries are
written in TypeScript and export their build output from `dist/`.

| Package                 | What it holds                                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@tabbymail/core`       | Client-side cryptography and the clients of the service: key derivation (`deriveMaster`, `splitMaster`), account keys and their wrapping, the recovery code, `prepareAccountSetup`, encrypted sync entries, `ServiceClient` (web session), `DeviceClient` and `SyncClient` (devices). Runs in the browser, Node and Electron. |
| `@tabbymail/engine-api` | Types only: the protocol between an interface and the mail engine.                                                                                                                                                                                                                                                            |
| `@tabbymail/engine`     | The mail engine: `createEngine(platform)` answers protocol requests.                                                                                                                                                                                                                                                          |
| `@tabbymail/ui`         | The React interface of the app (`<App engine={connection} />`), the building blocks, the stylesheet, the texts in both languages and the screen drafts.                                                                                                                                                                       |
| `@tabbymail/service`    | The central service (Fastify, SQLite through Kysely): accounts, invitations, sessions, devices, sync entries and their event stream, mail, and its program `tabbymail`.                                                                                                                                                       |
| `@tabbymail/web`        | The web interface the service delivers (React, built with Vite, from the building blocks of `ui`).                                                                                                                                                                                                                            |
| `@tabbymail/desktop`    | The Electron shell and its installers.                                                                                                                                                                                                                                                                                        |
| `@tabbymail/testkit`    | Shared test helpers.                                                                                                                                                                                                                                                                                                          |

Dependencies point one way: `engine` uses `engine-api`; `ui` uses
`engine-api`; `desktop` puts `engine` and `ui` together; `web` uses `core` and `ui`;
`service` uses only `DEFAULT_KDF` and the API types of `core`, and the
built files of `web`.

The service, its configuration and its program are described for
operators in the [operation guide](../operations/installation.md).

## Service

`packages/service/src/` is split by concern:

| Module                                                     | What it does                                                                                                                                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config.ts`                                                | Reads and validates the environment; `CONFIG_VARIABLES` lists every name it reads                                                                                         |
| `commands.ts`, `program.ts`, `cli.ts`                      | `COMMANDS` (the source of the help), `runProgram` (runs one command, returns the exit code), the entry point                                                              |
| `server.ts`                                                | `buildServer`: Fastify with strict JSON schemas, one error handler, the API, `/healthz` and the web interface                                                             |
| `db.ts`, `migrations/`                                     | SQLite (WAL, foreign keys, `secure_delete`) and the numbered migrations run at start                                                                                      |
| `invitations.ts`, `administration.ts`, `sessions.ts`       | Account logic: invite and accept, list and change accounts, sessions with idle expiry, CSRF tokens and required steps                                                     |
| `sign-in.ts`, `auth-hash.ts`, `rate-limit.ts`, `secret.ts` | Checking an authentication key, a second-factor code or a recovery proof under the sign-in limits (web and devices), the Argon2id hash, the limits, the server secret key |
| `second-factor.ts`                                         | `createSecondFactor`: TOTP keys sealed with AES-256-GCM under the server secret key; start, confirm, check (each code once), drop                                         |
| `account-security.ts`                                      | `createAccountSecurity`: password change, new recovery code and switching off the second factor of the signed-in user                                                     |
| `password-reset.ts`, `address-changes.ts`                  | Reset links (keep or start empty) and contact address changes with their mailed links                                                                                     |
| `notifications.ts`                                         | `createNotifier`: the notification mails about an account; a mail that cannot be sent is logged by its code only                                                          |
| `devices.ts`                                               | Device registration, `requireDevice` (bearer check), `deviceRefusal`, the device list, locking and pausing                                                                |
| `sync.ts`, `events.ts`                                     | Pulling and pushing sync entries with revisions; `createEventHub`, the open event streams                                                                                 |
| `mail.ts`, `mail-texts.ts`                                 | `createMailer` over Nodemailer; every mail in German and English                                                                                                          |
| `routes/*.ts`                                              | The HTTP routes under `/api/v1`, one file per area                                                                                                                        |

`buildServer` takes the database, the secret key, an optional `Mailer`, an
optional `Clock` and an optional `heartbeatMs` (25 s by default), so tests
replace mail and time and shorten the heartbeat without a network or
waiting.

The migration `0002_devices` adds the tables `clients` (the kinds of
program that may register; seeded with `desktop`), `devices` and `items`;
devices and items go with their account when it is deleted. The migration
`0003_recovery` adds `reset_tokens` and `address_changes` (only the hash of
a mailed token is stored) and, on `accounts`, the last accepted TOTP step
and whether a sign-in with the recovery code is still open.

### HTTP API

All routes live under `/api/v1` and speak JSON. Binary values travel as
Base64url strings. Every error is `{ "error": { "code", "message" } }`;
clients act on `code`.

| Route                                                                                                            | Purpose                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /auth/prelogin`                                                                                            | KDF parameters of a user name (stable made-up ones for unknown names)                                                                |
| `POST /auth/login`, `POST /auth/logout`                                                                          | Sign in with the derived authentication key, and `totp` or `recoveryProof` as the second step; sign out                              |
| `GET /me`, `PUT /me/language`                                                                                    | The signed-in account with `secondFactorOn` and `requiredSteps`; its language                                                        |
| `GET /me/keys`                                                                                                   | The account's KDF parameters and wrapped keys, to re-wrap them in the browser                                                        |
| `PUT /me/password`, `PUT /me/recovery-code`                                                                      | Store keys re-wrapped under a new password or a new recovery code (old password, and code when on)                                   |
| `POST /me/totp/start`, `POST /me/totp/confirm`, `DELETE /me/totp`                                                | Second factor: a new key and its `otpauth://` URI; switch on with a code; switch off with password and code                          |
| `POST /me/contact-address`, `POST /contact-address/confirm`                                                      | Mail a confirmation link to a new address; confirm it with the token (no session)                                                    |
| `POST /password-reset/request`                                                                                   | Mail a reset link; always 204                                                                                                        |
| `GET /password-reset/:token`, `POST /password-reset/:token/recovery-key`, `POST /password-reset/:token/complete` | Check a reset link; get the account key wrapped under the recovery code for its proof; store the new keys (`mode` `keep` or `empty`) |
| `GET /invitations/:token`, `POST /invitations/:token/accept`                                                     | Check an invitation; set up the account with keys made in the browser                                                                |
| `GET /admin/accounts`, `POST /admin/invitations`                                                                 | List accounts; invite (administrators only)                                                                                          |
| `POST /admin/accounts/:id/deactivate`, `activate`, `grant-admin`, `revoke-admin`, `DELETE /admin/accounts/:id`   | Change or delete an account; refused for the last active administrator                                                               |
| `GET /me/devices`, `POST /me/devices/:id/lock`                                                                   | The account's devices that are not locked; lock (remove) one                                                                         |
| `POST /devices`                                                                                                  | Register a device with user name, authentication key, kind, name and, when on, `totp`                                                |
| `GET /device/session`                                                                                            | The registered device's state (`active` or `paused`), keys and the account's revision                                                |
| `GET /sync/items?since=<revision>`, `PUT /sync/items`                                                            | Pull the entries changed after a revision; push entries                                                                              |
| `GET /sync/events`                                                                                               | Server-sent events: `changed` with the new revision, `state` `locked` or `paused`                                                    |

The password never reaches the service: `ServiceClient` in `core` asks for
the KDF parameters, derives the authentication key locally and sends only
that. Sign-in sets the cookie `tabbymail_session` (HTTP-only,
`SameSite=Strict`, secure under an `https://` base address) and returns a
CSRF token that every changing request repeats in the header
`x-csrf-token`. The request and response types are in
`packages/core/src/api-types.ts` (`@tabbymail/core/api-types`), shared by
the service and its clients.

When the second factor is on, `POST /auth/login` with the right key but no
code answers 401 `second_factor_required`; the client asks for the code and
signs in again with `totp`, or with `recoveryProof`, the proof of a
recovery code. A sign-in with the recovery code ends the second factor and
gives a session whose `requiredSteps` lists `recoveryCode` and
`secondFactor`: until both are done (`PUT /me/recovery-code`, then
`POST /me/totp/start` and `confirm`) every other route answers 403
`second_factor_setup_required`, and devices cannot register. The TOTP key
is stored sealed with the server secret key; `createSecondFactor` checks a
code and stores its step in one transaction, so each code works once.

A password change, a new recovery code and both kinds of reset never send
a password or recovery code: the browser unwraps the account key with the
old secret and sends the keys wrapped under the new one, together with the
new authentication key. A password change ends the account's other web
sessions; a reset ends all of them. A reset with `mode` `empty` gives the
account a new account key, deletes all its sync entries and sets its
devices to `paused`.

`createNotifier` sends the notices about a password change, switching off
the second factor, a sign-in with the recovery code, a reset and a changed
contact address (to the old address). A notice that cannot be sent never
fails the action; the service logs only the error code.

The routes of a device (`/device/...`, `/sync/...`) do not use the cookie:
they take `Authorization: Bearer <deviceId>.<credential>`, the credential
`POST /devices` returned once. `requireDevice` answers 401
`unknown_device`, 403 `device_locked`, 403 `account_deactivated` or, for a
paused device outside `GET /device/session`, 403 `device_paused`, in that
order, and records the device's last contact at most once a minute.
Device registration counts against the same sign-in limits as the web
sign-in.

### Sync entries and the event stream

The service stores sync entries without being able to read them. Each
entry belongs to a collection (`mailbox`, `mail-password`, `signature`,
`setting`, `own-key`, `peer-key`), has an id in UUID form and carries an
envelope encrypted on the device. Every accepted entry raises the
account's revision by one and is stored with it; a deletion stays as a
marker without content, so devices that were offline learn of it.
`GET /sync/items?since=n` returns everything above `n` in revision order.
An upload is at most 4 MiB, one envelope at most 256 KiB; an entry whose
key generation is not the account's current one is refused with 409
`stale_key_generation`. When two devices change the same entry, the later
arrival at the service wins.

After every accepted upload the event hub writes `event: changed` with
`{"revision":n}` to every open `GET /sync/events` stream of the account.
Locking a device writes `event: state` with `{"state":"locked"}` to its
streams and ends them; a reset that starts empty writes
`{"state":"paused"}` to all streams of the account and ends them;
deactivating or deleting an account in the web interface ends its streams
at once. Every 25 s the hub writes a comment
line as a heartbeat and ends the streams of devices that may no longer be
served, which covers changes made by server commands in another process.

### Adding a command or a configuration variable

A command is an entry in `COMMANDS` and a case in `program.ts`; a
variable is a name in `CONFIG_VARIABLES` and its parsing in `readConfig`.
Describe either in the operation guide
([commands](../operations/commands.md),
[configuration](../operations/configuration.md)); the documentation tests
compare both lists with those pages.

## Devices and sync in core

A device registers with `DeviceClient` and keeps its entries in step with
`SyncClient`. Two devices of one account:

```ts
import { randomBytes } from "node:crypto";
import {
  DeviceClient,
  MemorySyncStore,
  SyncClient,
  settingItemId,
} from "@tabbymail/core";

async function device(name: string) {
  const client = new DeviceClient({ baseUrl: "http://127.0.0.1:8080" });
  const { accountId, accountKey, keys } = await client.register({
    username: "alice",
    password: "correct horse battery staple",
    kind: "desktop",
    name,
    deviceKey: new Uint8Array(randomBytes(32)),
  });
  const sync = new SyncClient({
    client,
    store: new MemorySyncStore(),
    accountId,
    accountKey,
    keyGeneration: keys.keyGeneration,
  });
  return { sync, accountKey };
}

const laptop = await device("Laptop");
const desktop = await device("Desktop");
desktop.sync.onChange((entries) => console.log(JSON.stringify(entries)));
desktop.sync.start();

const id = settingItemId(laptop.accountKey, "theme");
await laptop.sync.set("setting", id, {
  schema: 1,
  key: "theme",
  value: "dark",
});
```

The second device prints, within moments:

```
[{"collection":"setting","id":"3b145862-9774-b059-08a7-c37ebc564f00","content":{"schema":1,"key":"theme","value":"dark"}}]
```

- `DeviceClient` makes the calls of a device. `register` asks for the KDF
  parameters, derives the authentication key and the key-encryption key
  (on the calling thread, or through the `derive` function you pass),
  registers, unwraps the account key and keeps the bearer for later
  calls. A device that registered before passes `deviceId` and
  `credential` to the constructor. `events` reads `GET /sync/events` as
  an async iterable of `SyncEvent`. Errors are the same `ServiceError` as
  `ServiceClient` throws.
- `SyncClient` pushes the pending changes first (split into uploads of at
  most 4 MiB), then pulls, decrypts and applies what is new in revision
  order; `onChange` gets the applied entries, a deleted one with
  `content: null`. `start` keeps the event stream open, syncs on each
  `changed`, and reconnects after 1 s, backing off to 30 s; a stream
  silent for 75 s counts as lost. When the device is locked, unknown or
  its account deactivated, `onStateLost` fires once with the code and the
  client stops. `stop` closes the stream and waits for a running sync.
- `SyncStore` is where a device keeps its entries, the revision it has
  seen and its queue of changes not yet sent. `MemorySyncStore` keeps
  them in memory; a store of your own implements the same seven methods.
  Remote entries do not overwrite an entry with a pending local change.
- `encryptItem` and `decryptItem` seal an entry's content with a key
  derived from the account key; the account, the entry's id, its
  collection and the key generation are bound to it, so an envelope moved
  to another entry fails to decrypt. Content fields a version does not
  know are kept and written back. `settingItemId` gives a setting the
  same id on every device; `newItemId` a random one for everything else.
  The content types per collection are in `packages/core/src/schemas.ts`.

`ServiceClient` gained `listDevices` and `lockDevice` for the web
interface's **My devices** page. `register` takes `totp` when the account's
second factor is on.

## Account keys in core

A password change, a new recovery code and a reset with the recovery code
keep the account key, so synced data stays readable; only its wrapping
changes. `packages/core/src/account-keys.ts` prepares the request bodies:

- `preparePasswordChange(old, new, keys)`: opens the account key with the
  old password (`WrongSecretError` if wrong) and wraps it under the new
  one, with new KDF parameters and authentication key.
- `prepareRecoveryCode(password, keys)`: a new recovery code and the
  account key wrapped under it.
- `prepareResetKeep` and `prepareResetEmpty`: the keys of a reset with
  the old recovery code, or with a new, empty account key; both return a
  new recovery code.
- `recoveryProofOf(code)`: the proof of a typed recovery code that the
  service compares, never the code itself.

`ServiceClient` makes the matching calls: `keys`, `changePassword`,
`setRecoveryCode`, `startTotp`, `confirmTotp`, `disableTotp`,
`changeContactAddress`, `confirmContactAddress`, `requestPasswordReset`,
`getPasswordReset`, `resetRecoveryKey` and `completePasswordReset`.
`signIn` takes a fourth argument, `{ totp }` or `{ recoveryCode }`, for the
second step.

## Web interface

`packages/web/src/` is a single-page React app that the service serves for
every path outside the API. `router.tsx` maps `/login`, `/account`,
`/devices`, `/admin`, `/forgot-password` and the pages of mailed links,
`/invite/<token>`, `/reset/<token>` and `/confirm-address/<token>`, to the
pages in `pages/`; `session.tsx` holds the one `ServiceClient` and the
signed-in account and sends the browser to `/login` when a session has
ended. While the account has `requiredSteps`, every page of a signed-in
user shows `pages/recovery-setup.tsx` instead. Key derivation and every
preparation of keys from `core` run in a web worker (`kdf.worker.ts`,
called through `kdf.ts`), so the page stays responsive while Argon2id
works. `qr-code.tsx` draws the QR code of the authenticator app with
lean-qr.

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

## Interface package

`@tabbymail/ui` serves the app and the web interface alike. It has three
entry points and a stylesheet:

| Import                     | What it gives                                          |
| -------------------------- | ------------------------------------------------------ |
| `@tabbymail/ui`            | `<App>`, the app window                                |
| `@tabbymail/ui/blocks`     | The building blocks                                    |
| `@tabbymail/ui/i18n`       | Languages, the translator, `I18nRoot` and `useI18n`    |
| `@tabbymail/ui/styles.css` | The one global stylesheet, served from `src/` as it is |

### Building blocks

`packages/ui/src/blocks/` holds the controls every view is made of, built
on [react-aria-components](https://react-spectrum.adobe.com/react-aria/)
for keyboard use and accessibility:

- `controls.tsx`: `Button`, `IconButton`, `TextField`, `PasswordField`
  (with show and hide), `SelectField`, `Checkbox`, `Switch`, `Badge`,
  `BusyIndicator`, `LanguageSelect`
- `overlays.tsx`: `Dialog`, `ConfirmDialog` (destructive confirmations
  name what is lost), `Notice` (info, warning, error, success; inline or
  as a banner), `EmptyState`, `RecoveryCodeDisplay` (groups of four, copy,
  print)
- `collections.tsx`: `List` and `ListRow`, `Tree` and `TreeRow`,
  `Toolbar`, `MenuButton`, `Tabs`

Variants are set as `data-variant`; states are styled in CSS through the
`data-*` attributes react-aria sets (`data-hovered`, `data-pressed`,
`data-focus-visible`, `data-disabled` and so on).

### Stylesheet and tokens

`src/styles/styles.css` holds no rules of its own: it imports
`tokens.css` and one file per block group under `src/styles/blocks/`.
`tokens.css` defines the colours as CSS variables by role (background,
surface, text, muted text, accent, selection, error, warning, success,
border), the type sizes (12, 14, 16 and 20 px), the spacing base of 4 px
and the focus ring. The colours follow the system's light or dark mode;
`data-theme="light"` or `"dark"` on `<html>` overrides it.

Nothing inside `packages/ui/src` imports CSS. Only the entries do: the web
page (`packages/web/src/main.tsx`), the app window
(`packages/desktop/renderer/main.tsx`) and the drafts. Layout rules of the
real window and page live beside their entry (`renderer/window.css`,
`packages/web/src/page.css`).

### Texts and languages

Every text the user sees is in German and English. The texts live in
`packages/ui/src/i18n/resources/`, one file per group, each exporting
`en` and `de`:

```ts
export const en = { check: "Check" /* ... */ } as const;
export const de: Messages<typeof en> = { check: "Prüfen" /* ... */ };
```

`Messages<typeof en>` demands the same keys, so a text missing in one
language fails `pnpm build`. `resources/index.ts` assembles the groups into
the namespaces `blocks` (texts of the blocks themselves), `app` and `web`;
a new group is added there. A component reads its texts with
`useI18n("<namespace>")`, which gives `t`, the current `language` and
`setLanguage`; the tree is wrapped in `I18nRoot` with a translator from
`createTranslator`.

The first language is German when the primary subtag of
`navigator.language` is `de`, and English otherwise. A language picked in
`LanguageSelect` is stored in `localStorage` under `tabbymail.language`
and wins from then on.

### Screen drafts

`pnpm drafts` starts Vite on `packages/ui/drafts/`, a page of its own that
imports the ui sources directly; it is type checked by `pnpm build` but
never built into the app or the service. Each module in `drafts/views/`
and `drafts/pages/` exports `views`, a list of `DraftView`:

```ts
{
  id: "app-mail",          // also the address: #app-mail/empty
  name: "Mail",            // the view's name in the product
  surface: "app",          // "app", "app-small", "web" or "sheet"
  states: ["default", "remote-content", "bad-signature", "empty", "busy", "error"],
  render: (state) => <Mail state={state} />,
}
```

`drafts/registry.ts` collects all modules with `import.meta.glob`, so a new
file appears in the bar without touching a shared list. Texts of a draft
module sit beside it in `<group>.texts.ts` (`en` and `de` as above) and
are read with `useDraftTexts("<group>", texts)` from `drafts/texts.ts`.
Sample data sits in `<group>.sample.ts`. The bar itself
(`drafts/bar.tsx`) is English only.

### The app window's content security policy

The app window allows styles only from its own files plus one inline
`<style>` that react-aria injects for pressable elements, allowed by its
hash in `packages/desktop/src/main.ts`. After every upgrade of
react-aria-components, check that the injected text is unchanged: the
hash of the current text is

```sh
node -e "console.log(require('crypto').createHash('sha256').update('@layer {\n  [data-react-aria-pressable] {\n    touch-action: pan-x pan-y pinch-zoom;\n  }\n}').digest('base64'))"
```

which prints `38RhXrc7EdReTKsOm23ZPOCUgniTUUcjky8QOOrQx6o=`. If the
window's developer console reports a `style-src` violation, compute the
hash of the new text the same way and replace it in the policy.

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
The installers carry the app identifier `dev.webcodingcat.tabbymail`
(`appId` in `packages/desktop/electron-builder.yml`).

## Tests

| Kind        | Command         | Where                               |
| ----------- | --------------- | ----------------------------------- |
| Fast (unit) | `pnpm test`     | `packages/*/test/*.test.ts`, Vitest |
| End-to-end  | `pnpm test:e2e` | `e2e/*.spec.ts`, Playwright         |

The end-to-end tests run in two Playwright projects: `app` (`e2e/app.spec.ts`)
installs the app from the installer in `packages/desktop/release/`, and
`web` (`e2e/web.spec.ts`) drives the web interface of the built service in
Chromium with an English locale. Run `pnpm build` and
`pnpm --filter @tabbymail/desktop dist` before them; one project alone runs
with `pnpm test:e2e --project web`. On Linux they need a
display (`xvfb-run pnpm test:e2e`). `launchApp` starts the app with
`--lang=en-US` (on Linux also `LC_ALL=en_US.UTF-8`), so the tests find the
English labels whatever the language of the machine.

The documentation is checked by fast tests in
`packages/testkit/test/docs.test.ts`: every command and option of the
server program must appear in `docs/operations/commands.md`, every
variable the service reads in `docs/operations/configuration.md` (and no
other), every relative link must resolve, and every view the user guide
in `docs/user/` names as `**<name>** view` must be a view of the product.

### Testkit

`@tabbymail/testkit` holds the helpers the tests share; use them instead
of writing your own:

| Helper                      | What it does                                                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `tempDir(prefix)`           | A temporary folder; `remove()` retries until a deadline                                                                                        |
| `startService(options)`     | Starts the built service on a temporary data folder and a free local port (extra variables in `options.env`); gives `url`, `dataDir`, `stop()` |
| `runCommand(service, args)` | Runs a command of the server program (for example `invite`) against a started service; gives `code`, `stdout`, `stderr`                        |
| `startMailServer(users)`    | A local IMAP and SMTP test mail server with the given users                                                                                    |
| `installApp()`              | Installs the app from this system's installer into a temporary folder                                                                          |
| `launchApp(app, name)`      | Starts an installed app with its own data folder; gives the Playwright window                                                                  |

### CI

`.github/workflows/ci.yml` runs lint, type check, fast tests and build on
Linux, and builds the installer and runs the end-to-end tests on Windows,
Linux and macOS.
