# ARCHITECTURE: Tabbymail

## Overview

Tabbymail has two programs in the first version: the central service and
the desktop app. The service stores accounts, devices and encrypted sync
entries and delivers the web interface; it never sees a password, a key or
mail. The app is split into an interface and a mail engine that talk only
through a message protocol, so the same engine can later run behind a
mobile interface or on a webmailer's server. A shared core holds the key
derivation, the encryption of sync entries and the sync client; it runs
unchanged in the browser, in Node and in Electron.

## Components

All packages live in one pnpm workspace under `packages/`.

### core (`@tabbymail/core`)

- Purpose: key hierarchy, encryption of sync entries, sync protocol client.
  No Node and no browser API beyond `fetch`, `crypto.getRandomValues` and
  WebAssembly, so it runs everywhere.
- Interface:
  - `deriveMaster(password, kdf) → master` and `splitMaster(master) →
    { authKey, kek, offlineSeed }`
  - `createAccountKeys()`, `wrapKey(key, kek)`, `unwrapKey(wrapped, kek)`
  - `recoveryCode.generate()`, `recoveryCode.parse(text)`,
    `recoveryCode.format(bytes)`, `recoveryCode.lastGroup(text)`,
    `recoveryCode.derive(bytes) → { recoveryKek, recoveryProof }` (the
    20 bytes `parse` returns)
  - `recoveryProofOf(code)`, `preparePasswordChange`, `prepareRecoveryCode`,
    `prepareResetKeep`, `prepareResetEmpty` (key preparation for password
    change, new recovery code and both kinds of reset); a wrong old
    password or recovery code throws `WrongSecretError`
  - `sealForOffline(key, offlinePublicKey)`, `openOffline(sealed,
    offlineSeed)`
  - `encryptItem(item, accountKey, context)`, `decryptItem(envelope,
    accountKey, context)` (`context`: `ItemContext` with accountId, itemId,
    collection, keyGeneration), `settingItemId(accountKey, key)`,
    `newItemId()`, `COLLECTIONS` and the content types per collection
    (`ItemContent`, `MailboxContent`, …)
  - `ServiceClient` (typed calls to the API below for the web interface,
    with `listDevices` and `lockDevice`, and `signIn` taking a second step
    `{ totp } | { recoveryCode }`), `DeviceClient` (the bearer
    calls of a device: `register` with `totp?`, `session`, `pullItems`, `pushItems`,
    `events`), both on one fetch wrapper and error mapping
    (`ServiceError`), and `SyncClient`
    (pull, push, event stream, conflict rule; `onStateLost` with
    `device_locked`, `account_deactivated` or `unknown_device`) over a
    `SyncStore` interface (revision, entries, pending changes);
    `MemorySyncStore` serves tests, the engine brings its own store
  - `schemas`: the content schemas of the sync collections
- Depends on: nothing in the workspace

### engine-api (`@tabbymail/engine-api`)

- Purpose: the types of the protocol between an interface and the mail
  engine; types only.
- Interface: see "Engine protocol"
- Depends on: nothing in the workspace

### engine (`@tabbymail/engine`)

- Purpose: everything a mail program does without drawing: session with the
  service, local data and its lock, mailboxes, fetching, MIME, PGP, S/MIME,
  search, sending.
- Interface: `createEngine(platform) → { handle(request), onEvent(listener) }`
  speaking the engine protocol. `platform` provides what differs per
  program: `dataDir`, `fetch` (optional, HTTP to the service; defaults to
  the global `fetch`), `keystore` (get, set, delete of the device
  credential), `notify(notification)`, `openStore(path, key)` (the
  encrypted database), `mailTransport` (IMAP and SMTP connections).
- The engine uses ImapFlow and Nodemailer only inside the default
  `mailTransport`, and the database only through `openStore`. Everything
  else in the engine is free of Node-only modules.
- Depends on: core, engine-api

### ui (`@tabbymail/ui`)

- Purpose: the React interface of the app and the building blocks both
  interfaces share (UI-SPEC.md).
- Interface: `<App engine={EngineConnection} />`, where `EngineConnection`
  is `{ request(method, params), subscribe(listener) }`. The subpath
  `@tabbymail/ui/blocks` exports the building blocks for the web
  interface; `@tabbymail/ui/i18n` exports the interface languages
  (`Language`, `resolveLanguage`, `createTranslator`, `I18nRoot`,
  `useI18n`, `LANGUAGE_STORAGE_KEY` `tabbymail.language`; i18next with
  typed resources, the English shape is the reference);
  `@tabbymail/ui/styles.css` is the one global stylesheet (tokens and block
  styles), imported only by the entries of web, desktop renderer and drafts.
- Depends on: engine-api; react-aria-components, i18next

### service (`@tabbymail/service`)

- Purpose: the central service and its server commands.
- Interface: the HTTP API below; the program `tabbymail` with `serve` and
  the commands of CLI-01 and CLI-02; configuration through `TABBYMAIL_*`
  variables.
- Depends on: none of the client packages; it treats all key material as
  opaque bytes. It shares the request and response types with core
  (exported from `core/api-types`) and takes `DEFAULT_KDF` from core, so
  the stable fake prelogin answer for unknown names matches real ones.

### web (`@tabbymail/web`)

- Purpose: the web interface, a single-page application the service
  delivers: account setup, sign-in, own account, devices, recovery,
  administration.
- Interface: static files built into the service image; talks to the API
  with `ServiceClient`.
- Depends on: core, ui (only `@tabbymail/ui/blocks`, `@tabbymail/ui/i18n`
  and `@tabbymail/ui/styles.css`; the language rule is wired in as
  `createWebTranslator(navigatorLanguage, storage)`)

### desktop (`@tabbymail/desktop`)

- Purpose: the Electron shell.
- Processes: the main process owns windows, menu, tray, notifications and
  the keystore; the engine runs in an Electron utility process; the window
  runs `ui` sandboxed. Main connects window and engine with a message
  port; the window has no Node access.
- Depends on: engine, ui, engine-api

### testkit (`@tabbymail/testkit`)

- Purpose: shared test helpers: start a service on a temporary data
  folder, create accounts through the server command, start the test mail
  server, start app instances with separate data folders, a capturing SMTP
  server for mail from the service.
- Depends on: service, desktop (as programs)

## Keys

One password signs in and decrypts, but the two uses have separate keys
from the start.

- Master: `Argon2id(password, salt)`, 64 bytes; parameters stored per
  account (`m` = 64 MiB, `t` = 3, `p` = 1, 32-byte salt), so they can be
  raised later.
- From the master, by HKDF-SHA256 (the master as input key, no salt, the
  label as info) with distinct labels:
  - `authKey` (32 bytes, label `tabbymail/auth/v1`): proves identity. Sent
    to the service, which stores only an Argon2id hash of it.
  - `kek` (32 bytes, label `tabbymail/kek/v1`): never leaves the client;
    wraps the account key.
  - `offlineSeed` (32 bytes, label `tabbymail/offline/v1`): seed of an
    X25519 key pair, the offline unlock pair. Its public key is stored at
    the service.
- Account key: 32 random bytes, created at account setup. Encrypts all sync
  entries. Stored at the service twice, wrapped: once under `kek`, once
  under the recovery key. A password change or a reset with the recovery
  code re-wraps it; entries are not re-encrypted.
- Recovery code: 160 random bits, shown as 32 characters of Base32 in
  groups of four. HKDF gives `recoveryKek` (wraps the account key) and
  `recoveryProof` (the service stores its SHA-256 and compares). The user
  confirms having saved it by ticking a box and typing the last group.
- Key generation: a counter per account. A reset without the recovery code
  creates a new account key, raises the counter and discards all entries.
- Sharing pair: an X25519 key pair per account, created at setup; public
  key at the service, private key wrapped under the account key. Unused in
  the first version.
- Wrapping and entry encryption: XChaCha20-Poly1305 with a random 24-byte
  nonce. Sealing to a public key: ephemeral X25519, HKDF, then the same.

### Sync entry envelope

`version (1 byte, 0x01) | nonce (24 bytes) | ciphertext and tag`.
Key: `HKDF(accountKey, label tabbymail/items/v1)`. Associated data: the
UTF-8 text `tabbymail:item:v1|<accountId>|<itemId>|<collection>|<keyGeneration>`.
The plain text is JSON `{ "schema": <number>, ... }` per collection.

Collections and their content (every one starts with `"schema": 1`; a
reader keeps fields it does not know and writes them back):

- `mailbox`: `{ name, address, displayName, imap: { host, port, security },
  smtp: { host, port, security }, credential: { kind: "password", username,
  syncPassword }, signatureId }`; `security` is `tls`, `starttls` or
  `none`; `signatureId` is an item id or `null`
- `mail-password`: `{ password }`; its item id is the id of its mailbox;
  the entry is absent when `syncPassword` is off
- `signature`: `{ name, html, text }`
- `setting`: `{ key, value }`, one entry per setting key. Its item id is
  derived, so two devices that set the same key meet in one entry: the
  first 16 bytes of `HMAC-SHA256(HKDF(accountKey, label
  tabbymail/setting-id/v1), key)`, written as a UUID. Keys of the first
  version: `language` (`de`, `en`), `theme` (`system`, `light`, `dark`),
  `remoteContent` (`ask`, `always`), `notifications` (`true`, `false`),
  `mailContentTheme` (`auto`, `light`, `dark`: mail content follows the
  app's light or dark mode, or is shown light or dark regardless of it).
  Entries with a key a program does not know are kept untouched.
- `own-key`: `{ kind, addresses, ... }`. For `kind: "pgp"`:
  `{ secretKey, publicKey }`, both ASCII-armoured, the secret key without
  a passphrase. For `kind: "smime"`: `{ privateKey, certificate, chain }`:
  PKCS #8 and X.509 as Base64 of their DER form, `chain` a list.
- `peer-key`: `{ kind, addresses, trust, source }` with `publicKey`
  (ASCII-armoured) for `pgp` or `certificate` (Base64 DER) for `smime`;
  `trust` is `unknown`, `trusted` or `rejected`; `source` is `mail` or
  `import`

An item is identified by collection and item id together. Item ids are
random UUIDs unless stated above. The service sees of an entry: item id,
collection, size, revision, deleted flag, key generation.

### Local data of a device

- Device credential: 32 random bytes from the service at registration;
  identifies the device, decrypts nothing. Kept in the keystore of the
  operating system.
- Device key: 32 random bytes the device creates at registration and
  stores at the service; never written to the device's disk. The service
  hands it only to this device, and only while the account is active and
  the device is `active` or `paused`. A paused device has to open its own
  data, because that is the state it may upload after the new password
  was typed.
- Local data key: 32 random bytes; the key of the local database. Stored
  on the device twice, wrapped: under the device key, and sealed to the
  offline unlock public key.
- Online start: device credential → service returns the device key → local
  data key.
- Offline start: password → master → `offlineSeed` → local data key.
- After a password change, or a reset with the recovery code, the device
  finds a new offline unlock public key and new KDF parameters in the
  answer of its next session request, seals the local data key to the new
  public key and stores the parameters; until then the old password opens
  it offline. Nothing is typed on the device.
- Paused device (after a reset without the recovery code): the session
  request still returns the device key, so the local data opens, but the
  device shows only the "Paused" view. The user types the new password;
  the engine derives `authKey` and `kek` with the KDF parameters of the
  session answer, calls `resume`, unwraps the new account key, encrypts
  its sync entries again under it, seals the local data key to the new
  offline unlock public key and uploads as described under "Rules the API
  enforces". Offline, a paused device opens with the old password until
  it has resumed.
- A device whose credential the service no longer knows (`401
  unknown_device`: the account was deleted) keeps its local data and works
  offline with the password until the user signs out there.
- The local database (`store.db`, SQLite3 Multiple Ciphers, one file) holds
  the account key, the sync entries, fetched mail, the search index and
  mail passwords that are not synced. Beside it `device.json` holds what is
  not secret: service address, device id, the two wrapped copies of the
  local data key, the KDF parameters.
- Both carry a version: `device.json` a field `version` (1), `store.db`
  its `PRAGMA user_version` with numbered migrations the engine applies
  when it opens the file.
- The app does not close its local data again while it runs; it closes
  when the app quits.

## Service: data schema

SQLite, one file in the data folder (`TABBYMAIL_DATA_DIR`). Tables:

- `accounts`: id, username (unique, fixed), contact address, language,
  state (`invited`, `active`, `deactivated`), is_admin, kdf parameters and
  salt, auth hash, wrapped account key (password), wrapped account key
  (recovery), recovery proof hash, key generation, offline unlock public
  key, sharing public key, wrapped sharing private key, totp secret
  (encrypted with the server secret key), totp enabled, second factor
  setup required (set by a sign-in or reset with the recovery code while
  the second factor was on, cleared when a new one is connected),
  recovery sign-in open (set by a sign-in with the recovery code, cleared
  when a new second factor is connected or a reset completes), sync
  revision,
  seed open (set by a reset without the recovery code, cleared by the
  first accepted write)
- `invitations`, `reset_tokens`, `address_changes`: token hash, account,
  created, expiry, used; `reset_tokens` also counts wrong attempts,
  `address_changes` also holds the new address
- `accounts` also keeps the last accepted TOTP step (a code works once)
- `sessions`: token hash, account, CSRF token, created, last activity,
  signed in with the recovery code (web sessions)
- `clients`: id, kind, name, sign-in method; one built-in row of kind
  `desktop` with sign-in method `password`. A registered webmailer becomes
  a further row with a sign-in method of its own.
- `devices`: id, account, client, name, credential hash, device key, state
  (`active`, `locked`, `paused`), first sign-in, last contact
- `items`: account, item id, collection, revision, deleted, envelope,
  key generation

Migrations are numbered files applied at start.

## Service: configuration and public addresses

Configuration, all by environment variable:

- `TABBYMAIL_DATA_DIR`: the data folder (database, server secret key);
  default `/data` in the container image
- `TABBYMAIL_BASE_URL`: the address users reach the service at, for
  example `https://mail.example.org`; required. Links in mails are built
  from it, and it is what a user types as "address of the service" in the
  app.
- `TABBYMAIL_LISTEN`: host and port, default `0.0.0.0:8080`. The service
  speaks plain HTTP; TLS is the task of a reverse proxy.
- `TABBYMAIL_SMTP_HOST`, `TABBYMAIL_SMTP_PORT`, `TABBYMAIL_SMTP_SECURITY`
  (`starttls`, `tls` or `none`; default `starttls`), `TABBYMAIL_SMTP_USER`,
  `TABBYMAIL_SMTP_PASSWORD`, `TABBYMAIL_MAIL_FROM`
- `TABBYMAIL_TRUSTED_PROXIES`: optional, comma-separated addresses or
  ranges (CIDR) of the reverse proxy. Only from these does the service take
  the client address out of `X-Forwarded-For`; without it the address of
  the direct connection counts, for the per-address sign-in limit too.
- `TABBYMAIL_SECRET_KEY`: the server secret key, 32 bytes as Base64;
  optional. Without it the service creates the key at its first start as
  the file `secret.key` in the data folder, readable only by its own user.
  A backup of the data folder therefore holds everything; whoever sets
  the variable keeps the key apart from the database.

The server secret key encrypts the second-factor secrets with AES-256-GCM:
`version (0x01) | nonce (12 bytes) | ciphertext | tag (16 bytes)`.

Addresses below the base URL:

- `/api/v1/...`: the API
- `/healthz`: the health request, outside the API prefix
- `/`: the web interface. Its pages: `/login`, `/account`, `/devices`,
  `/admin`, `/forgot-password`, and the three pages that links in mails
  point to: `/invite/<token>`, `/reset/<token>`,
  `/confirm-address/<token>`. The service answers every path that is none
  of the above with the web interface, which routes in the browser,
  except a path whose last segment has a file extension: it gets the JSON
  404 of the error format.

## Service: HTTP API

JSON under `/api/v1`. Errors: HTTP status and
`{ "error": { "code": "<snake_case>", "message": "<text>" } }`. Binary
values are Base64url strings. Web sessions use the HttpOnly, SameSite=Strict
cookie `tabbymail_session` plus the header `X-CSRF-Token`, whose value
`POST /auth/login` and `GET /me` return; devices send
`Authorization: Bearer <deviceId>.<credential>`.

Error codes used so far (status, code): 400 `validation_error`,
`invalid_username`, `invalid_address`, `bad_request`, `unknown_client_kind`; 413 `body_too_large`;
415 `unsupported_media_type`; 500 `internal_error`; 401 `invalid_credentials`,
`not_signed_in`, `unknown_device`; 403 `csrf_failed`, `account_deactivated`
(right key of a deactivated account, or its device), `device_locked`,
`forbidden`; 404 `invalid_invitation`, `not_found`;
409 `username_taken`, `last_administrator`, `stale_key_generation`; 429 `too_many_attempts`;
401 `second_factor_required`; 403 `second_factor_setup_required`,
`device_paused`; 400 `invalid_code` (wrong code when confirming a new
second factor; not 401, which the web interface reads as an ended
session), `same_address`; 404 `invalid_reset_link`, `invalid_address_link`;
409 `second_factor_active`, `second_factor_off`; 503 `mail_unavailable`.

Sign-in and session (web)

- `POST /auth/prelogin` `{ username }` → `{ kdf }` (a stable fake answer
  for unknown names)
- `POST /auth/login` `{ username, authKey, totp?, recoveryProof? }` →
  session; `401 second_factor_required` if the second factor is on and
  neither is given. With `recoveryProof` the old second factor ends at once
  (secret dropped, setup required set) and the session is a recovery
  session: until it has stored a new recovery code (`PUT /me/recovery-code`)
  and connected a new second factor, it may only call `GET /me`,
  `GET /me/keys`, `PUT /me/language`, `PUT /me/recovery-code`,
  `POST /me/totp/start`, `POST /me/totp/confirm` and `POST /auth/logout`;
  every other route answers `403 second_factor_setup_required`. While the
  account has to connect a new second factor, this holds every web session
  of the account, not only the recovery session. The old recovery code stays
  valid until the new one is stored. While "recovery sign-in open" is
  set, a sign-in without `recoveryProof` answers `401
  second_factor_required` as well; after a reset with the recovery code
  the new password alone is enough.
- `POST /auth/logout`

Account setup and recovery (no session)

- `GET /invitations/:token` → `{ username, expiresAt }`
- `POST /invitations/:token/accept` `{ kdf, authKey, wrappedAccountKey,
  wrappedAccountKeyRecovery, recoveryProof, offlinePublicKey,
  sharingPublicKey, wrappedSharingPrivateKey, language }`
- `POST /password-reset/request` `{ username }` (always `204`)
- `GET /password-reset/:token` → `{ username, secondFactorRequired }`
- `POST /password-reset/:token/recovery-key` `{ recoveryProof }` →
  `{ wrappedAccountKeyRecovery }`
- `POST /password-reset/:token/complete` `{ mode: "keep" | "empty", totp?
  (empty, when the second factor is on), recoveryProof? (keep), kdf, authKey,
  wrappedAccountKey, wrappedAccountKeyRecovery, newRecoveryProof,
  offlinePublicKey, sharingPublicKey?, wrappedSharingPrivateKey? }`
- `POST /contact-address/confirm` `{ token }` → `{ address }`

Own account (web session)

- `GET /me` (with `secondFactorOn` and `requiredSteps`, a list of
  `recoveryCode` and `secondFactor` still open in a recovery session),
  `GET /me/keys`
- `PUT /me/password` `{ authKey, totp?, newKdf, newAuthKey,
  wrappedAccountKey, offlinePublicKey }`
- `PUT /me/recovery-code` `{ authKey, totp?, wrappedAccountKeyRecovery,
  recoveryProof }`
- `POST /me/contact-address` `{ address }`
- `PUT /me/language` `{ language }` → `204`
- `POST /me/totp/start` → `{ secret, uri }`; `POST /me/totp/confirm`
  `{ code }` → `204`; `DELETE /me/totp` `{ authKey, code }`.
  `start` is allowed while the second factor is off (`409
  second_factor_active` otherwise); `confirm` switches it on and clears
  setup required.
- `GET /me/devices`; `POST /me/devices/:id/lock`

Administration (web session of an administrator)

- `GET /admin/accounts`; `POST /admin/invitations` `{ username,
  contactAddress, language }` → `{ link, mailSent }`
- `POST /admin/accounts/:id/deactivate | activate | grant-admin |
  revoke-admin`; `DELETE /admin/accounts/:id`

Programs

- `POST /devices` `{ username, authKey, totp?, kind,
  name, deviceKey }` → `{ deviceId, credential, accountId, keys }`; `400
  unknown_client_kind` for a kind without a `clients` row or with another
  sign-in method than `password`; `401 second_factor_required` if the
  second factor is on and no code is given, so the app asks for the code
  in a second step; `403 second_factor_setup_required` while the account
  has to connect a new second factor (the recovery code is accepted only
  in the web interface). The app asks
  `POST /auth/prelogin` for the KDF parameters first.
- `GET /device/session` → `{ state, accountId, deviceKey, kdf,
  offlinePublicKey, keyGeneration, revision }`; `state` is `active` or `paused`. Every other
  case is an error, see the rules below.
- `GET /sync/items?since=<revision>` → `{ items, revision }`;
  `PUT /sync/items` `{ items, seed? }` → `{ revision }`; `GET /sync/events`
  (server-sent events: `changed` with the new revision, `state` with the
  new device state)
- `POST /device/resume` `{ authKey }` → `{ keys, uploadRequired }` (paused
  device after the new password was typed); the device is `active`
  afterwards. `401 invalid_credentials` for a wrong password.
- `GET /device/devices`; `POST /device/devices/:id/lock`;
  `DELETE /device/self` (sign out)

Shapes used above

- `kdf`: `{ algorithm: "argon2id", memoryKiB, passes, parallelism, salt }`
- `keys`: `{ kdf, wrappedAccountKey, keyGeneration, offlinePublicKey,
  sharingPublicKey, wrappedSharingPrivateKey }`; `GET /me/keys` returns
  the same
- An item as the service returns it: `{ id, collection, revision, deleted,
  keyGeneration, envelope }`; as a device sends it: the same without
  `revision`. The service refuses items of another key generation than the
  account's with `409 stale_key_generation`.

Health (outside `/api/v1`)

- `GET /healthz` → `{ status, database }`, `200` when the database
  answers, `503` otherwise

### Rules the API enforces

- Conflict rule: the service gives every accepted write the next revision
  of the account; of two writes to one item id the later arrival wins.
  A delete is a write with `deleted: true` and an empty envelope.
- What a device request gets, checked in this order: an unknown device id
  or credential (also after its account was deleted) `401 unknown_device`;
  a `locked` device `403 device_locked` on every request, and it wipes
  itself; a device of a deactivated account `403 account_deactivated`,
  with no key and no data; a `paused` device may call only
  `GET /device/session`, `POST /device/resume` and `DELETE /device/self`,
  everything else is `403 device_paused`.
- The device lists (`GET /me/devices`, `GET /device/devices`) leave out
  `locked` devices; the interfaces call locking "Remove". The service
  keeps the row, so the device is told to wipe itself when it comes back.
- Reset without the recovery code: the service stores the new keys,
  raises the key generation, deletes all items, sets all devices of the
  account to `paused` and marks the account "seed open". The first
  accepted `PUT /sync/items` closes the mark, whoever sends it.
  `resume` answers `uploadRequired: true` while the mark is open. Such a
  device sends its whole state in one `PUT /sync/items` with `seed: true`;
  the service accepts a seeding write only while the mark is open and
  answers `409 generation_already_seeded` afterwards. A device that gets
  this answer, or `uploadRequired: false`, discards its own sync entries
  and takes over the state of the service. So of several paused devices
  the first upload wins.
- Second factor: TOTP as rfc6238 with SHA-1, 6 digits and a 30-second
  step, a 160-bit secret; the service accepts the current step and one
  before and after, and each code only once. There are no separate
  recovery codes of the second factor: the account's recovery code replaces
  it (see `/auth/login` and the reset).
- A sign-in, a `resume` or a reset step with a wrong password, code or
  proof answers `401 invalid_credentials` without saying which part was
  wrong.
- Validity: invitation 7 days, reset link 1 hour, address confirmation
  24 hours, web session 30 minutes without activity.
- The server commands act on the database directly and are not limited by
  the last-administrator rule's web check, as IDEA.md defines whoever runs
  commands on the server as administrator.

## Engine protocol

Requests `{ id, method, params }`, responses `{ id, result }` or
`{ id, error: { code, message } }`, events `{ event, data }`. All values
are JSON; binary content (attachments, raw mail) is passed as `Uint8Array`
by copy (structured clone), never in a transfer list: on the Electron port
a transferred buffer arrives as `null` (EXPERIMENTS E11). The transport is
not part of the protocol: Electron message port in the first version.

Method groups (the full list with types is `engine-api`):

- `system.*`: `check` (engine version and the service's health answer)
- `session.*`: `state`, `signIn`, `unlockOffline`, `resume`, `signOut`,
  `devices`, `lockDevice`
- `mailboxes.*`: `list`, `test`, `add`, `update`, `remove`, `setPassword`
- `folders.*`: `list`, `create`, `rename`, `remove`
- `messages.*`: `list` (a window of a folder: offset, limit, sort), `get`,
  `body`, `attachment`, `setFlags`, `move`, `remove`, `allowRemoteContent`
- `search.*`: `query`
- `compose.*`: `create`, `update`, `attach`, `suggestRecipients`,
  `encryptionState`, `send`, `discard`
- `signatures.*`, `settings.*`: `list`, `set`, `remove`
- `keys.*`: `list`, `generatePgp`, `importPgp`, `importPkcs12`,
  `importPeer`, `setTrust`

Events: `session.changed`, `sync.changed`, `folder.changed`,
`message.changed`, `mail.new`, `task.failed`.

The interface never receives a list longer than the window it asked for;
lists are paged by the engine.

A phase that adds methods, events or API calls writes their types in
`engine-api` and `core/api-types` first; interface, engine and service
are then built against them in parallel.

## HTML mail

The engine parses the message and hands the interface the HTML part with
inline images resolved to data. The interface cleans it with DOMPurify and
shows it in an `iframe` with the `sandbox` attribute (no scripts, no same
origin) under a content security policy that allows no network. "Load
remote content" for one mail relaxes only image loading. When the setting
`mailContentTheme` (`auto` with the app in dark mode, or `dark`) asks for
dark, the interface adapts the mail's colours to dark inside that frame;
light shows it as sent.

## Signed and encrypted mail

- Outgoing: the engine builds the inner MIME part, canonicalises it (CRLF
  line ends), signs those bytes and wraps them as `multipart/signed`
  (rfc1847); encryption wraps the result as PGP/MIME `multipart/encrypted`
  (rfc3156) or as `application/pkcs7-mime` (rfc8551). The finished message
  goes to the mail transport as raw bytes.
- Incoming: the engine cuts the signed part out of the raw message by its
  boundary and verifies exactly those bytes, also when the signed part lies
  inside decrypted content. postal-mime parses everything else.
- PGP: own keys are generated as version 4 keys (Ed25519 with Curve25519,
  or RSA), which GnuPG 2.4 accepts; version 6 keys are read but not
  generated.
- S/MIME, first version: RSA certificates. Signing with RSA PKCS #1 v1.5
  and SHA-256; RSA-PSS signatures are verified. Encryption with AES-256-CBC
  and RSA PKCS #1 v1.5 key transport when sending; RSA-OAEP and PKCS #1
  v1.5 are both read. Mail encrypted with AES-GCM is shown as "cannot be
  decrypted: unsupported encryption".
- PKCS #12 import accepts the current form (PBES2, AES-256-CBC) and the
  legacy forms (3DES, RC2-40).
- A failed verification or decryption is a result shown with the mail,
  never an error that hides the mail.

## Extension to the target vision

- Calendar in the programs (CalDAV): new sync collection `calendar-account`
  with access settings, a new engine method group `calendar.*` and new
  views; core, envelope and API stay unchanged.
- Contacts (CardDAV): as calendar, with a collection `contacts-account` and
  a method group `contacts.*`.
- Webmailer: its server runs the same `engine` with a `platform` that keeps
  keys in memory and stores its database encrypted; the browser runs `ui`
  over a WebSocket transport of the unchanged engine protocol. At the
  service it is a `clients` row of kind `webmailer` with its own
  credential; a sign-in flow on a page of `web` hands it a session key;
  each session is a `devices` row, so locking and the device list work as
  for desktop devices.
- Mobile apps: an interface of their own (or `ui` in a mobile web shell)
  speaks the unchanged engine protocol; the engine runs on the device with
  a mobile `platform`. Only `mailTransport`, `openStore` and `keystore`
  are replaced; the mail logic, core and service stay unchanged.
- More interface languages: further i18next resource files; the language
  field of an account and of the app already takes any language code.
- Signed installers: signing settings in the electron-builder
  configuration and secrets in the release workflow.
- Device credential bound to the TPM: another `keystore` implementation of
  the desktop `platform`.
- Switching off starting without the service: an account setting the
  engine reads; it then keeps no offline copy of the local data key.
- Hardware key as second part of the offline lock: the offline copy of the
  local data key gets a second wrap; `device.json` records which wraps
  exist.

"Possible later" stays open: OAuth mailboxes are a further `credential`
kind; an external database is another Kysely dialect (PostgreSQL behind
the same queries; MySQL or MariaDB with a branch for the statements that
use `onConflict` or `returning`); sharing uses the sharing pair every account already has; several
accounts in one app means several engine sessions, each with a data folder
of its own; passkeys are a further second-factor kind beside `totp`.

## Verified assumptions

Details and how to repeat each check are in research/EXPERIMENTS.md.

- Electron is not heavier in memory than a shell on the system browser on
  Windows: measured, about 200 MB for both (E1).
- Two app instances with separate data folders can be driven in one test:
  confirmed on Windows; Linux and macOS are proven by the first CI run of
  phase 01 (E2).
- The key hierarchy gives the same bytes in Node and in Chromium, Firefox
  and WebKit, and Argon2id at 64 MiB takes about 0.2 seconds (E3).
- The encrypted local database with full-text search runs in the engine's
  utility process and in the packaged app (E4).
- S/MIME works against OpenSSL with RSA certificates, with node-forge
  beside PKI.js for two cases; AES-GCM does not (E5).
- PGP works against GnuPG 2.4 with keys of version 4 (E6).
- The test mail server runs as a plain Node process; the testkit delivers
  by recipient itself (E7).
- The signed part of a mail has to be cut from the raw message by the
  engine (E8).
- The device credential can be kept through Electron's asynchronous
  `safeStorage` calls (E9).
- Kysely runs queries and migrations on SQLite; PostgreSQL later needs no
  query changes, MySQL and MariaDB would (E10).
