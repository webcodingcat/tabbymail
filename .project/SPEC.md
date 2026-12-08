# SPEC: Tabbymail

Goals and non-goals are in IDEA.md, the requirements in REQUIREMENTS.md.

## Stack

One language, TypeScript, for the service, the web interface, the app and
the shared core. Reasoning, rejected alternatives and sources are in
DECISIONS.md ("Stack: TypeScript with Electron as web shell").

Language and tools

- TypeScript 7.0, strict mode, ES modules; TypeScript 6 is installed beside
  it as the package `typescript` for typescript-eslint, which needs its API
- Node.js 24 (LTS line "Krypton"): the line Electron 45 bundles, so the same
  code runs in the service and in the app. Node 26 is the newer LTS line; it
  follows when Electron bundles it.
- pnpm 12 with one workspace for all packages
- Vitest 5 for `unit` tests, Playwright 1.65 for `e2e` tests (browser and
  Electron)
- ESLint 10 and Prettier 3; `/wcc:prepare` installs the newest release of
  these lines and the lockfile fixes it

Central service

- Fastify 5 (HTTP API and delivery of the web interface)
- better-sqlite3 13.2 (built-in database, 13.1.1 or later) with Kysely 0.29
  for queries and migrations
- Nodemailer 10.6 to send mail through the operator's SMTP server
- otpauth 9.6 for the second factor
- Container image on the official Node 24 image, published to GitHub
  Container Registry

Web interface and app interface

- React 19 with Vite 8
- react-aria-components 1.23 (accessible building blocks, styled by the
  project's own CSS)
- i18next 27 for German and English
- Tiptap 3.35 (MIT core extensions only) as editor for formatted mail
- lean-qr 2.7 (MIT) draws the QR code of the second factor as SVG in
  the web interface
- DOMPurify 3.5 to clean HTML mail before display

Desktop app

- Electron 45 (newest stable line; supported lines are the latest three),
  packaged with electron-builder 26
- better-sqlite3-multiple-ciphers 13.2 for the encrypted local database
  with full-text search (FTS5)
- Electron `safeStorage` for the device credential (keystore of the
  operating system)

Shared core (runs in browser, Node and Electron)

- hash-wasm 4.13 (Argon2id)
- @noble/ciphers 2.4 (XChaCha20-Poly1305), @noble/hashes 2.5 (HKDF,
  SHA-256), @noble/curves 2.5 (X25519)

Mail

- ImapFlow 2.12 (IMAP), Nodemailer 10.6 (SMTP), postal-mime 4.2 (parsing)
- OpenPGP.js 6.3 (PGP), PKI.js 4.0 with asn1js 4 as the single shared copy
  (S/MIME, PKCS #12)
- node-forge 1.4, used under its BSD-3-Clause option, only for what PKI.js
  cannot do: PKCS #12 files in legacy encodings and RSA PKCS #1 v1.5 key
  transport (E5 in research/EXPERIMENTS.md)
- The MIME structure of signed and encrypted mail is built by the project's
  own code, and the signed part of a received mail is cut from the raw
  message by the project's own code; no library provides either (E8).

Test environment

- ImapKit 6.3 with smtp-server 3.21 as local IMAP and SMTP server, started
  as a plain Node process on all three systems
- GnuPG 2.4 and OpenSSL 3.5 command-line tools to produce and check the
  interoperability fixtures of CRY-09; the fixtures are committed, so the
  tools are needed only to regenerate them
- Docker Engine 29 to build and run the container image

Identifiers in code

- Workspace root package: `tabbymail`
- Package scope: `@tabbymail/` with the packages `core`, `engine-api`,
  `engine`, `ui`, `service`, `web`, `desktop`, `testkit`
- Server program: `tabbymail` (inside the container image)
- App identifier: `dev.webcodingcat.tabbymail`
- Environment variables of the service: prefix `TABBYMAIL_`

## References

External descriptions the project must match. Agents read the part a phase
touches here instead of relying on memory.

- IMAP4rev1 and extensions: https://www.rfc-editor.org/rfc/rfc3501 (IMAP),
  rfc2177 (IDLE), rfc7162 (CONDSTORE, QRESYNC), rfc6851 (MOVE); what the
  app expects of a mail server
- Message format and MIME: rfc5322, rfc2045 to rfc2049, rfc2183
- Signed and encrypted MIME: rfc1847 (multipart/signed and
  multipart/encrypted), rfc3156 (PGP/MIME), rfc8551 (S/MIME 4.0), rfc5652
  (CMS), rfc7292 (PKCS #12)
- OpenPGP: rfc9580 and rfc4880 (keys of version 4)
- TOTP: rfc6238; `otpauth://` URI as authenticator apps read it:
  https://github.com/google/google-authenticator/wiki/Key-Uri-Format
- Argon2: rfc9106; HKDF: rfc5869; XChaCha20-Poly1305:
  https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-xchacha-03
- All at https://www.rfc-editor.org/rfc/rfc<number>, read at the stated
  number; none is copied into the repository.

## Accounts and secrets

What the user has to provide before the implementation runs. Values never
appear here, only names.

- GitHub: login of `gh`, with the scopes `repo`, `workflow` and
  `write:packages`; creates the repository, pushes, reads CI results and
  publishes releases and the container image
- SMTP server for the manual acceptance checks (ACPT-02) only, optional
  until phase 10: `TABBYMAIL_SMTP_HOST`, `TABBYMAIL_SMTP_PORT`,
  `TABBYMAIL_SMTP_SECURITY`, `TABBYMAIL_SMTP_USER`,
  `TABBYMAIL_SMTP_PASSWORD`, `TABBYMAIL_MAIL_FROM` in `.env`. Automated
  tests use the local test mail server and need none.
- Server secret key (`TABBYMAIL_SECRET_KEY`): nothing to provide; the
  service creates it in its data folder when the variable is not set
  (ARCHITECTURE.md, "Service: configuration and public addresses").
- Access of agents to a running instance: none to provide. Tests create
  their accounts through the server command of CLI-01 in a temporary data
  folder.

## Machine prerequisites

- Elevated rights (administrator, root): none, for build, tests and
  operation.
- Node.js 24 and pnpm 12
- A C++ build chain is not needed: the native modules ship prebuilt
  binaries for Windows, Linux and macOS.
- The workspace allows the install scripts of `electron` and `esbuild`;
  pnpm 12 runs none by default, and without them the app does not start.
- Docker Engine 29 (Docker Desktop on Windows, running, with the user in
  its user group so no elevated rights are needed) to build and test the
  container image locally (OPS-01); the CI does the same on its Linux
  runner. Needed from phase 10 on.
- On Linux: a display for the app tests (`xvfb-run` in the CI) and a
  keyring service (libsecret) for the device credential. On Ubuntu 24.04
  the app tests may need the setting that lets Chromium's sandbox start;
  phase 01 settles which one with its first CI run.
- The `e2e` tests run locally on the system of this machine (Windows); the
  other two systems are covered by the CI.

## Repository

- Host: https://github.com/webcodingcat/tabbymail, public; created public at the user's
  request
- Tool: `gh` logged in with the scopes `repo`, `workflow` and
  `write:packages`
- Licence: AGPL-3.0-only
- CI: `.github/workflows/ci.yml`, on pushes to `main` and
  `wcc/milestone-*` and on pull requests: lint, type check, `unit` tests
  and build on Linux; the `e2e` tests run there too, on Windows, Linux and
  macOS runners, because the success criterion in IDEA.md demands the
  walk-through on all three systems with every build. Runner images are
  pinned to a version, not `-latest`.

## Release

- Version tag: `vX.Y.Z`; next version: the first milestone is `v0.1.0`,
  afterwards minor per milestone, the user confirms
- Remote: `origin`, https://github.com/webcodingcat/tabbymail
- Tools: `gh` logged in with the scopes `repo`, `workflow` and
  `write:packages`
- Before the tag: CI green on the pushed commit of `main`
  (`gh run list --branch main --limit 1`)
- The tag starts: the workflow `release.yml`, which builds the unsigned
  installers on Windows, Linux and macOS runners and the container image
  `ghcr.io/webcodingcat/tabbymail`, and attaches the installers to the
  release
- Notes: the message of the annotated tag
  (`gh release create --notes-from-tag`)
- Done when: `gh release view <tag>` lists one installer each for Windows,
  Linux and macOS, and
  `docker manifest inspect ghcr.io/webcodingcat/tabbymail:<version>`
  succeeds

## Documentation

Every phase brings them up to date for what it delivers. They describe what
is built, never the target vision. Their requirements are in category `DOC`
of REQUIREMENTS.md.

- D1 User guide: `docs/user/`, for users of the app and the web interface,
  one short guide per main workflow (set up the account, sign in on a
  device, add a mailbox, read and write mail, encrypt and sign, lock a
  device, forgot the password, sign out). Uses the names of views and
  buttons from UI-SPEC.md.
- D2 Operation guide: `docs/operations/`, for self-hosters: installation
  from the container image, configuration (`configuration.md`), server
  commands (`commands.md`), backup, update.
- D3 README.md: what Tabbymail is, where the guides are, how to build and
  run it for development.
- D4 Developer guide: `docs/dev/` and `CONTRIBUTING.md`, for outside
  contributors: structure of the packages, setup, tests, the interface
  between interface and mail engine, contribution rules.
