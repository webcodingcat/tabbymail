# EXPERIMENTS: Tabbymail

What the feasibility check tried and what came out of it. The code of the
experiments is deleted; every entry contains what is needed to understand and
repeat the result.

The planning of every phase reads this file, so nothing is found out
twice.

All entries: checked on 2026-12-08 on Windows 11 x64 with Node 26.14.0 and,
for the Node side, again with the Node 24.23.0 inside Electron 45.6.1
(`ELECTRON_RUN_AS_NODE=1 electron.exe <script>`); no difference was seen.

General pitfalls found on the way:

- npm 11 and pnpm 12 do not run install scripts unless allowed; `esbuild`
  needs its script, and electron-builder's `electron-winstaller` must be
  listed (as `false`) or `pnpm install` fails. Electron 45 has no install
  script any more: it downloads its binary on first use (see E12).
- better-sqlite3 and better-sqlite3-multiple-ciphers 13.2 are N-API modules
  with the binaries of all platforms inside the package; no rebuild and no
  compiler. The same binary loads in Node and Electron.
- Electron's Node uses BoringSSL; `crypto.argon2Sync` of Node 26 does not
  work there. hash-wasm is unaffected.

## E1 A web shell on the system browser uses clearly less memory than Electron

- Result: refuted (on Windows)
- Checked on: 2026-12-08, with Electron 45.6.1 and electron-builder
  26.18.0 against Tauri 2.13.0 with Node 26.14 as sidecar (tauri-plugin-shell
  2.6.0, WebView2 158)
- By: experiment
- Status: valid

How it was checked:

```
Same UI in both: three panes, virtualised list over 20,000 rows served by
the logic process, one HTML mail in <iframe sandbox srcdoc>.
Electron: logic in the main process, sandboxed window, Menu.setApplicationMenu(null),
          electronLanguages ["en-US","de"].
Tauri:    externalBin node-x86_64-pc-windows-msvc.exe, script as resource,
          Command.sidecar(...).spawn(), JSON lines over stdio.
Measured: release builds, process tree by ParentProcessId, sum of
          PrivateMemorySize64 and WorkingSet64 after 20 s idle; three runs.
```

Observed: Electron 183–211 MB private memory in 5 processes, first mail
shown after 0.28–0.43 s. Tauri with Node 201–221 MB in 9–10 processes
(seven `msedgewebview2.exe`, `node.exe` 34 MB, the app 7 MB, `conhost.exe`),
first mail after 0.65–1.04 s. Installer 107.8 MB against 27.1 MB; installed
310 MB against about 103 MB.

Consequence: on Windows the system browser is Chromium with the same
processes, so only the download shrinks. Electron was chosen. macOS and
Linux were not measured.

## E2 Playwright drives two instances of the Electron app in one test

- Result: confirmed on Windows; Linux and macOS from documentation only
- Checked on: 2026-12-08, with Playwright 1.65.2, Electron 45.6.1
- By: experiment
- Status: valid

How it was checked:

```js
// main process, before ready
if (process.env.TABBY_EXP_USER_DATA) app.setPath('userData', process.env.TABBY_EXP_USER_DATA);
// test
const launch = (name) => electron.launch({ args: ['.'], cwd: here,
  env: { ...process.env, TABBY_EXP_USER_DATA: path.join(tmp, name) }, timeout: 30000 });
const [a, b] = await Promise.all([launch('A'), launch('B')]);
```

Observed: both windows driven in one test, each writing only into its own
folder; window sandboxed with context isolation; engine in
`utilityProcess.fork` reached over a `MessageChannelMain` port handed
through the preload. The same test passed against the packaged app
(`executablePath`).

Consequence: the desktop shell takes its data folder from an environment
variable. Pitfalls: the single-instance lock is per data folder, so a test
never starts two instances on one folder; the `nodeCliInspect` fuse must
stay enabled in the build the tests drive; Windows keeps files locked
briefly after `close()`, so cleanup retries with a deadline. Linux needs a
display (Xvfb); on Ubuntu 24.04 the Chromium sandbox may need a `sysctl`
change or `--no-sandbox` (not verified). The first CI run on Linux and
macOS is planned for phase 01. The utility process entry was CommonJS; an
ES-module entry is untested.

## E3 The core crypto gives the same bytes in Node and in browsers, and Argon2id at 64 MiB is fast enough

- Result: confirmed
- Checked on: 2026-12-08, with hash-wasm 4.13.0, @noble/ciphers 2.4.0,
  @noble/hashes 2.5.0, @noble/curves 2.5.0 (MIT); Playwright browsers
  Chromium 159, Firefox 159, WebKit 27.2
- By: experiment
- Status: valid

How it was checked:

```js
master = await argon2id({ password, salt, parallelism: 1, iterations: 3,
  memorySize: 65536, hashLength: 64, outputType: 'binary' });
// sealed box: ephPub = x25519.getPublicKey(ephSecret)
// key = hkdf(sha256, x25519.getSharedSecret(ephSecret, recipientPub), concat(ephPub, recipientPub), info, 32)
// xchacha20poly1305(key, nonce).encrypt(plain); recipient public key = x25519.getPublicKey(offlineSeed)
```

Observed: Argon2id took 191–251 ms in Node, Electron's Node, Chromium,
Firefox and WebKit. Master, derived keys, wrapped key and sealed box were
byte-identical everywhere. Wrong seed or changed associated data make
decryption throw.

Consequence: the key hierarchy of ARCHITECTURE.md works as designed.
Imports: `@noble/ciphers/chacha.js`, `@noble/hashes/hkdf.js`,
`@noble/hashes/sha2.js`, `@noble/curves/ed25519.js`. Timing on phones is
unknown and matters only for later milestones.

## E4 The encrypted local database works in the engine's process and survives packaging

- Result: confirmed
- Checked on: 2026-12-08, with better-sqlite3-multiple-ciphers 13.2.0
  (SQLite 3.54.1), Electron 45.6.1, electron-builder 26.18.0
- By: experiment
- Status: valid

How it was checked:

```js
const db = new Database(file);
db.pragma("cipher='chacha20'");
db.pragma(`key="raw:${hex64}"`);
db.exec("CREATE VIRTUAL TABLE mail_fts USING fts5(subject, body, tokenize='unicode61 remove_diacritics 2')");
```

Observed: in an Electron utility process FTS5 queries work, the file shows
no SQLite header and no plain text, WAL mode works. A wrong or missing key
fails with `SQLITE_NOTADB`, but only at the first statement. The packaged
app (`electron-builder --dir`, `npmRebuild: false`) passed the same test;
the module was moved to `app.asar.unpacked` automatically.

Consequence: `openStore` runs a query to detect a wrong key. The packaging
excludes the other platforms' `prebuilds/*.node`, `deps/` and `src/` of the
module (34 MB otherwise).

## E5 PKI.js 4.0 covers S/MIME and PKCS #12 import

- Result: confirmed in part; three gaps closed with node-forge
- Checked on: 2026-12-08, with pkijs 4.0.1, asn1js 4.1.0, node-forge 1.4.4,
  OpenSSL 3.5.9; RSA-2048 test certificates
- By: experiment
- Status: valid

How it was checked:

```
PFX.fromBER → pfx.parseInternalValues({ password, checkIntegrity: true })
  → authenticatedSafe.parseInternalValues({ safeContents: [{ password }, …] })
  → bag.bagValue.parseInternalValues({ password })      (password as UTF-8 bytes)
openssl cms -verify -binary -inform DER -in sig.der -content part.txt -CAfile ca.crt
signedData.verify({ signer: 0, data, trustedCerts: [ca], checkChain: true, extendedMode: true })
openssl cms -decrypt / openssl cms -encrypt [-aes-256-gcm] [-keyopt rsa_padding_mode:oaep]
```

Observed:

- PKCS #12: files in OpenSSL 3's default form import with PKI.js, also
  with non-ASCII passwords. Legacy forms (RC2-40, 3DES, SHA-1 MAC) fail in
  PKI.js with `Unknown "contentEncryptionAlgorithm"` and import with
  node-forge; node-forge fails on the modern form with a non-ASCII
  password.
- Detached SignedData works in both directions with OpenSSL (RSA PKCS #1
  v1.5 with SHA-256; RSA-PSS from OpenSSL verifies). A tampered part and a
  missing CA throw; they do not return `false`.
- EnvelopedData with RSA-OAEP and AES-256-CBC works in both directions.
  RSA PKCS #1 v1.5 key transport, which OpenSSL writes by default, fails in
  PKI.js in both directions ("Unrecognized algorithm name"), because
  WebCrypto has no such encryption. Unwrapping the content key with
  node-forge (`privateKey.decrypt(bytes, 'RSAES-PKCS1-V1_5')`) and
  decrypting the content separately works (AES-256-CBC and 3DES).
- AES-GCM (AuthEnvelopedData) works in neither direction.

Consequence: PKCS #12 import tries PKI.js first and falls back to
node-forge on the unknown-algorithm error. Key transport with RSA PKCS #1
v1.5 is done with node-forge around PKI.js's structures. AES-GCM is not
supported in the first version. Only RSA certificates were tested.
Fixture pitfalls: use `openssl pkcs8 -topk8 -nocrypt -outform DER` for
keys WebCrypto reads; in Git Bash pass non-ASCII passwords with
`-passout file:` and set `MSYS_NO_PATHCONV=1` for `-subj`.

## E6 OpenPGP.js 6.3 exchanges mail with GnuPG

- Result: confirmed with the default key type
- Checked on: 2026-12-08, with openpgp 6.3.3, GnuPG 2.4.9
- By: experiment
- Status: valid

How it was checked:

```
openpgp.generateKey({ userIDs, format: 'object' })           // v4, Ed25519 legacy + Curve25519
openpgp.sign({ message: createMessage({ binary }), detached: true })   → gpg --verify sig.asc part.txt
openpgp.encrypt(...) → gpg --decrypt;   gpg --detach-sign / --encrypt → openpgp.verify / decrypt
```

Observed: signatures and encryption work in both directions, also signed
and encrypted together; gpg's secret-key export is read. Keys of
`type: 'curve25519'` and version 6 keys (`v6Keys: true`) are rejected by
gpg 2.4.9.

Consequence: `keys.generatePgp` uses the default key type (or RSA) and
never version 6 keys while GnuPG 2.4 is in use. Stop gpg's daemons after
making fixtures (`gpgconf --kill all` with the same `GNUPGHOME`).

## E7 A local IMAP and SMTP test server runs as a plain Node process

- Result: confirmed; delivery by recipient needs a few lines in the testkit
- Checked on: 2026-12-08, with imapkit 6.3.0, smtp-server 3.21.9, imapflow
  2.12.2, nodemailer 10.6.4
- By: experiment
- Status: valid

How it was checked:

```js
const server = imapkit({ plugins: ['IDLE','CONDSTORE','MOVE','UIDPLUS','SPECIAL-USE','AUTH-PLAIN'],
  users: { alice: { password: 'apass' }, bob: { password: 'bpass' } } });
const imapPort = await server.start(0, '127.0.0.1');
// own SMTPServer beside it: onData → server.control.account(user).addMessage('INBOX', { raw })
```

Observed: ImapFlow logs in, lists, fetches, appends, searches, flags,
creates folders and moves; in IDLE the `exists` event came 115–140 ms
after delivery; the same inside an Electron utility process. ImapKit's
built-in SMTP puts a message into the sender's own INBOX, whoever the
recipient is.

Consequence: the testkit starts its own `SMTPServer` and delivers per
recipient as above. The default tree has only INBOX; Sent, Drafts and
Trash come from the `storage` option. ImapFlow enters IDLE only after a
pause; tests wait for `client.idling`. TLS to the test server is untested.

## E8 postal-mime hands out the exact bytes of a signed body part

- Result: refuted; a small splitter replaces it
- Checked on: 2026-12-08, with postal-mime 4.2.1
- By: experiment
- Status: valid

How it was checked:

```
Parse a multipart/signed message made by `openssl cms -sign -binary`;
verify the signature against what postal-mime returns, then against the
bytes cut from the raw message by boundary.
```

Observed: postal-mime returns decoded text and the signature as an
attachment, but no raw bytes of a part; verification against the decoded
text fails. A splitter of about 25 lines (boundary from the top
Content-Type, the line break before a delimiter belongs to the delimiter,
line ends normalised to CRLF) gives bytes that verify.

Consequence: the engine cuts the signed part out of the raw message
itself, also inside decrypted content; postal-mime does the rest. Fixture
pitfall: on Windows generate with `-binary` from CRLF input.

## E9 Electron keeps the device credential in the keystore of the operating system

- Result: confirmed on Windows; Linux and macOS from documentation only
- Checked on: 2026-12-08, with Electron 45.6.1
- By: experiment
- Status: valid

How it was checked:

```js
await safeStorage.isAsyncEncryptionAvailable();
const blob = await safeStorage.encryptStringAsync(secret);
const { result } = await safeStorage.decryptStringAsync(blob);
```

Observed: works in the main process after `ready`, in development and
packaged; a second start decrypts what the first wrote. The synchronous
calls are announced for removal in Electron 46.

Consequence: the desktop `keystore` uses the asynchronous calls. On Linux
`getSelectedStorageBackend()` returns `basic_text` when no keyring service
runs, and then nothing is protected (see DECISIONS.md, "Linux without a
keyring service"). On macOS an unsigned build may be asked for Keychain
access again after every update.

## E10 Kysely runs the service's queries and migrations on SQLite

- Result: confirmed for SQLite and PostgreSQL; refuted for MySQL and MariaDB with the same queries
- Checked on: 2026-12-08, with kysely 0.29.9, better-sqlite3 13.2.0
- By: experiment
- Status: valid

How it was checked:

```js
import { Kysely, SqliteDialect } from 'kysely';
import { Migrator } from 'kysely/migration';
new Migrator({ db, provider: { getMigrations: async () => ({ '0001_accounts': { up }, '0002_items': { up } }) } }).migrateToLatest();
```

Observed: migrations apply once, in name order, recorded in
`kysely_migration`; transactions, `returning`, upsert with `onConflict`
and blob columns work. Compiled for MySQL, `on conflict` and `returning`
are emitted unchanged, which MySQL does not have. MariaDB is only a
community dialect.

Consequence: migrations are modules imported into one object, not files
read at run time. A later external database is straightforward for
PostgreSQL; MySQL or MariaDB would need a branch for the statements that
use `onConflict` or `returning`.

## E11 Electron runs main process and engine as ES modules and loads the window from a custom protocol

- Result: confirmed, except the preload, which must be CommonJS
- Checked on: 2026-12-08, Windows 11, with Electron 45.6.1, Vite 8.4.2,
  React 19, @vitejs/plugin-react 6.3.1, electron-builder 26.18.0
  (`--dir`, asar)
- By: experiment
- Status: valid

How it was checked: a package with `"type": "module"`, a main process and
an engine entry as plain `.js` ES modules (`utilityProcess.fork(path)`),
importing an ES-module-only and a CommonJS dependency; a sandboxed window
with context isolation; the engine port handed main → preload → main
world; the Vite renderer (`base: './'`) loaded by `loadFile` and by an
`app://` protocol; all unpacked, packaged in asar, and against the Vite
dev server.

```js
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]); // before ready
protocol.handle('app', (req) => { const file = path.normalize(path.join(rendererDir, decodeURIComponent(new URL(req.url).pathname)));
  if (!file.startsWith(rendererDir)) return new Response('no', { status: 403 });
  return net.fetch(pathToFileURL(file).toString()); });
// preload.cjs: ipcRenderer.on('engine-port', (e) => window.postMessage('engine-port', '*', e.ports));
```

Observed: main and engine run as ES modules unpacked and from `app.asar`
(no `.mjs` needed; dependencies import from asar); the main world has no
`require`, `process` or `module`. A preload with `import` syntax fails
with only a `preload-error` event ("Cannot use import statement outside a
module"); CommonJS syntax works in `.cjs` and `.js`. An `ArrayBuffer` in
the transfer list of the renderer's port arrives in the engine as `null`
without an error; the same bytes as `Uint8Array` by structured clone
arrive intact in both directions (20 MiB round trip about 40 ms). With
`loadFile` the page could `fetch('file:///C:/Windows/win.ini')` despite a
CSP `default-src 'self'`; with `app://` the same fetch was blocked.

Consequence: main process, engine and renderer are ES modules; the
preload is CommonJS (`preload.cts` or bundled), tiny and without
dependencies. The window is loaded from an `app://` protocol registered
before `ready`, serving only the renderer folder with a path check, plus a
CSP; not with `loadFile`. Binary content goes over the Electron port as
`Uint8Array` by copy, never in a transfer list. The port is sent after
`did-finish-load`; the main world checks `ev.source === window`. The
engine's runtime packages are `dependencies` of the packaged package
(electron-builder skips `devDependencies`). Use `import.meta.url` instead
of `__dirname`. A `typeof require` check inside the Vite bundle sees
Rolldown's shim, so check the main world from outside. Linux and macOS
not tried.

## E12 electron-builder packages the pnpm workspace into installers a test can install without elevated rights

- Result: confirmed on Windows (NSIS) and Linux (AppImage, deb unpacked);
  macOS not tried
- Checked on: 2026-12-08, Windows 11 x64 and Ubuntu 24.04.5 (Docker,
  non-root), with pnpm 12.26.0, Electron 45.6.1, electron-builder 26.18.0,
  esbuild 0.28.2, Playwright 1.65.2, @electron/fuses 2.1.3,
  better-sqlite3-multiple-ciphers 13.2.0
- By: experiment
- Status: valid

How it was checked: a mini workspace like the project (`engine-api`,
`engine` with the encrypted native database, `ui` with a static `dist/`,
`desktop` with ESM main, ESM utility entry and CJS preload, all importing
workspace packages), packaged, installed and launched with
`_electron.launch({ executablePath })`.

```js
// desktop bundle (esbuild); preload CJS, main and utility ESM
const common = { bundle: true, platform: "node", target: "node24", external: ["electron", "better-sqlite3-multiple-ciphers"] };
build({ ...common, entryPoints: ["src/main.js"], outfile: "build/main.js", format: "esm" });
build({ ...common, entryPoints: ["src/utility.js"], outfile: "build/utility.js", format: "esm" });
build({ ...common, entryPoints: ["src/preload.cjs"], outfile: "build/preload.cjs", format: "cjs" });
// electron-builder: extraMetadata { main: build/main.js, name: tabbymail }, files [build/**, package.json], npmRebuild: false
```

```powershell
Start-Process -FilePath $installer -ArgumentList "/S","/D=$dest" -Wait   # NSIS oneClick, perMachine false; no UAC
Start-Process -FilePath "$dest\Uninstall <executableName>.exe" -ArgumentList "/currentuser","/S" -Wait
```

Observed: without bundling, electron-builder finds the pnpm workspace and
packs the workspace packages into asar, main and utility work, but the
sandboxed preload fails with "module not found: @tabbymail/engine-api".
Bundled, the installed app passed fully (asar holds `build/` and only the
native module). electron-builder 26.18.0 changes no fuse by default; the
hardened set (`runAsNode: false`, `enableNodeOptionsEnvironmentVariable:
false`, `enableCookieEncryption`, `enableEmbeddedAsarIntegrityValidation`,
`onlyLoadAppFromAsar: true`, `enableNodeCliInspectArguments: true`) works
with Playwright; with the inspect fuse off, `electron.launch` only times
out. `grantFileProtocolExtraPrivileges: false` breaks `loadFile` from
asar (the `app://` protocol of E11 does not need it). NSIS per user
installs into `%LOCALAPPDATA%\Programs\<name>` with an HKCU uninstall key
and shortcuts, all removed by the silent uninstall; `/D=` must be last and
unquoted. The AppImage needs libfuse2 unless run with
`APPIMAGE_EXTRACT_AND_RUN=1` (or `--appimage-extract`); deb installs need
root, `dpkg -x` works without. A scoped package name breaks the Linux
build (`executableName` check) and names the deb into a subfolder.
`pnpm install` fails with `ERR_PNPM_IGNORED_BUILDS` for
`electron-winstaller@5.4.0` (pulled in by electron-builder) until
`allowBuilds` lists it (as `false`; NSIS does not need it). Electron 45.6.1
has no install script: its binary is downloaded on the first
`require('electron')` or by `install-electron`. A build takes about 50 s;
installers are 127 to 132 MB.

Consequence: `desktop` bundles its three entries (preload CJS, main and
utility ESM, native modules external and listed in desktop's own
`dependencies`) and copies the `ui` build output beside them. Set an
unscoped `extraMetadata.name` and `executableName` and an `artifactName`
(`${productName}-${version}-${arch}.${ext}`). Linux ships an AppImage;
tests run it with `APPIMAGE_EXTRACT_AND_RUN=1`. Every build a test drives
keeps the inspect fuse on. A test installing the real appId replaces a
copy the developer installed, so it installs with `/D=<temp>` and
uninstalls in teardown; `createDesktopShortcut: false`. CI fetches the
Electron binary with `install-electron` before the tests, so parallel
workers do not race. The exclusion of other platforms' prebuilds from E4
still applies. macOS (dmg: `hdiutil attach -nobrowse -readonly`, copy the
`.app`, launch `Contents/MacOS/<name>`; expect no quarantine flag and an
ad-hoc signature) is the first macOS CI run of phase 01.

## E13 react-aria-components works in the app window under its CSP

- Result: confirmed, with one blocked inline `<style>` that a hash allows
- Checked on: 2026-12-08, Windows 11, with Electron 45.6.1, Node 24.23.0,
  react-aria-components 1.23.0 (react-aria 3.54.0), React 19.3.1,
  Vite 8.4.1, @vitejs/plugin-react 6.3.1
- By: experiment
- Status: valid

How it was checked: a Vite-built renderer (CSS as a `<link>`, no inline
`<style>`) with Dialog/Modal, Select, Menu and `VisuallyHidden`, served
from an `app://` handler and CSP copied from `packages/desktop/src/main.ts`
in a sandboxed, context-isolated window; driven by real input events
(`webContents.sendInputEvent`); a probe in the page recorded
`securitypolicyviolation` events, added `<style>` elements and
style-attribute mutations.

Observed: dialog, select popover (positioned under the trigger,
`--trigger-width` usable in CSS), menu keyboard actions, visually hidden
elements and scroll lock all work under `default-src 'self'; object-src
'none'; base-uri 'none'`; 124 style-attribute mutations from script
caused no violation (CSSOM is not covered by the CSP). Exactly one
violation: on the first mount of a pressable element react-aria injects
`<style id="react-aria-pressable-style">` (`touch-action: pan-x pan-y
pinch-zoom` on `[data-react-aria-pressable]`; `usePress`, skipped only
when `NODE_ENV === 'test'`, no option to turn off); nothing behaves
differently with mouse or keyboard. With
`style-src 'self' 'sha256-38RhXrc7EdReTKsOm23ZPOCUgniTUUcjky8QOOrQx6o='`
there are no violations and no console errors. The hash is reproduced by:

```sh
node -e "console.log(require('crypto').createHash('sha256').update('@layer {\n  [data-react-aria-pressable] {\n    touch-action: pan-x pan-y pinch-zoom;\n  }\n}').digest('base64'))"
```

Consequence: add that `style-src` with the hash to the app's CSP (and to
the web client's if it is as strict); never `'unsafe-inline'`. Re-check the
hash after every react-aria upgrade (the console prints the new one).
Popovers and the modal overlay render first with inline `opacity: 0` while
they measure: a test waits until that is gone before clicking an option.
`executeJavaScript` from main is not subject to the page CSP, so a
violation probe listens inside the page or on `console-message`. The Vite
dev server injects `<style>` that this CSP blocks; the finding holds for
the built bundle. Linux and macOS not tried.

## E14 The app window's language, localStorage, clipboard and print

- Result: confirmed on Windows; `--lang` on macOS and Linux not tried
- Checked on: 2026-12-08, Windows 11 (system language de-DE), with
  Electron 45.6.1, Node 24.23.0, @playwright/test 1.65 (`_electron`)
- By: experiment
- Status: valid

How it was checked: a minimal copy of the desktop main process
(`userData` and `sessionData` set to a custom folder before ready,
privileged `app` scheme, same CSP, sandboxed context-isolated window, empty
preload, no permission handlers), launched by Playwright with and without
`--lang`, restarted on the same and another data folder, hard-killed at
several delays, and driven by clicks on a copy and a print button.

Observed:

| Launch | `app.getLocale()` | `getPreferredSystemLanguages()` | `navigator.language` | `navigator.languages` |
|---|---|---|---|---|
| plain | `de` | `["de-DE"]` | `de` | `["de","de-DE"]` |
| `--lang=en-US` or `--lang=en` | `en-US` | `["de-DE"]` | `en-US` | `["en-US","de-DE"]` |
| `appendSwitch("lang","en-US")` before ready | `en-US` | `["de-DE"]` | `en-US` | `["en-US","de-DE"]` |
| `LANG`/`LC_ALL=en_US.UTF-8` | `de` | `["de-DE"]` | `de` | `["de","de-DE"]` |

`Intl`'s default follows `navigator.language`; `getLocale()` before ready
is `""`. localStorage persists across a normal restart on the same data
folder and is empty on another folder; a hard kill within about 3 s of
`setItem` loses the value (12 s later it survived), `flushStorageData()`
or a normal quit always keeps it. `navigator.clipboard.writeText` after a
click resolves and main's `clipboard.readText()` returns the text, with no
permission handler (Electron grants by default). `window.print()` fires
`beforeprint` and opens the Windows 11 system print dialog (owned by
explorer.exe), blocking the renderer until it closes; Playwright cannot
close it and a click that triggers it hangs.

Consequence: the renderer takes the interface language from the primary
subtag of `navigator.language`, falling back to English; never from
`getPreferredSystemLanguages()` and never by searching
`navigator.languages`. End-to-end tests launch the app with
`--lang=en-US` (on Linux also `LC_ALL=en_US.UTF-8`; on macOS `-AppleLanguages
"(en-US)"` may be needed, untested; CI runners are English anyway).
localStorage is fine for preferences; tests that restart the app close it
normally, never kill it. A future permission handler must allow
`clipboard-sanitized-write`. Printing is tested by stubbing
`window.print` in the page and asserting the call, or the print
stylesheet with `emulateMedia({ media: 'print' })`; never by opening the
real dialog.

## E15 Fastify serves server-sent events, closes cleanly, and limits bodies per route

- Result: confirmed; `inject` reads streams only with `payloadAsStream`
- Checked on: 2026-12-08, Windows 11, Fastify 5.12.8, light-my-request
  6.8.1, Node 24.23.0
- By: experiment
- Status: valid

How it was checked: a minimal Fastify app with a bearer `preHandler`, a
hijacked `text/event-stream` route and a `PUT` route with its own
`bodyLimit`, read through `inject` and through a real socket with `fetch`
and `http.get`, closed with streams open.

Observed: `reply.hijack()` then `reply.raw.writeHead(200, {Content-Type:
text/event-stream; charset=utf-8, Cache-Control: no-cache, no-transform,
Connection: keep-alive, X-Accel-Buffering: no})` and `reply.raw.write(...)`
streams each event as its own chunk; after the hijack, error handler and
onSend/onResponse hooks no longer run. A `preHandler` that throws still
yields the normal 401 JSON error, because the hijack happens only in the
handler. Client disconnect fires `reply.raw` 'close'
(writableFinished=false) then `request.raw` 'close'; `reply.raw.end()`
ends the stream cleanly on the client. With a stream open, `app.close()`
hangs by default (no return in 3 s); a `preClose` hook calling
`reply.raw.end()` on all open streams makes it return in 1 ms with a clean
end, while `forceCloseConnections: true` resets clients (ECONNRESET). Route
option `bodyLimit: 1048576` overrides the global 64 KiB; over the limit
Fastify answers 413 (mapped to `body_too_large`). Plain `inject` never
returns on an open stream; `inject({ payloadAsStream: true })` returns at
once and `res.stream()` yields chunks as they come, but destroying it does
not fire 'close' on the server.

Consequence: the events route hijacks after auth, keeps a registry of open
streams, removes entries on `reply.raw` 'close', ends them with
`reply.raw.end()` on lock, deactivation, deletion and in a `preClose`
hook; handler code after the hijack catches its own errors. `PUT
/sync/items` uses a route `bodyLimit`. Stream tests use `inject` with
`payloadAsStream: true`; only the client-disconnect test listens on port 0
with a real HTTP client.

## E16 Node's global fetch reads server-sent events incrementally, and aborts and failures can be told apart

- Result: confirmed
- Checked on: 2026-12-08, Windows 11, Node 24.23.0 (undici 7.30.2), global
  `fetch`, `node:http` server
- By: experiment
- Status: valid

How it was checked: `fetch` with an AbortSignal, the body read through
`pipeThrough(new TextDecoderStream()).getReader()`, split on blank lines;
the server sent a heartbeat right after the headers, timed events, one
event split over two writes, a gzip variant, then `res.end()`,
`socket.destroy()`, client `abort()` and `reader.cancel()`.

Observed: each write arrived 0–4 ms after it was sent, gzip included; the
split event was reassembled; `fetch()` resolves once headers are flushed.
`res.end()` gives `{done: true}`. `socket.destroy()` makes `read()` reject
with `TypeError: terminated`, cause code `UND_ERR_SOCKET`. `abort()` makes
`read()` reject with an `AbortError`, `abort(reason)` with the reason; the
server sees the close within 8 ms. A refused connection makes `fetch()`
reject with `TypeError: fetch failed`, cause code `ECONNREFUSED`; ports 1
and 9 give "bad port" instead.

Consequence: the engine reads the event stream with the injected `fetch`
and a small parser that keeps partial blocks (and a trailing `\r`) between
chunks. It tells its own abort apart by `signal.aborted`, and treats every
other `read()` or `fetch()` error and `done` as "connection lost,
reconnect".

## E17 Node's global fetch ends a silent response body after 300 s

- Result: confirmed (a limit the design must respect)
- Checked on: 2026-12-08, Windows 11, Node 24.23.0 (undici 7.30.2)
- By: experiment
- Status: valid

How it was checked: the server sent event-stream headers and then nothing;
the client blocked on `reader.read()`.

Observed: after 305.2 s the read rejected with `TypeError: terminated`,
cause code `UND_ERR_BODY_TIMEOUT`: undici's default `bodyTimeout` of 300 s
between received chunks. The global fetch cannot change it without an
`Agent` from the `undici` package.

Consequence: the service sends a heartbeat comment every 25–30 s, which
also keeps proxies from closing the idle connection; the client reconnects
on this error like on any other drop.

## E18 A small MIT library draws a QR code as SVG in the browser that a standard decoder reads

- Result: confirmed
- Checked on: 2026-12-08, Windows 11, Node 24.23.0, TypeScript 6.0.3
- By: experiment
- Status: valid

How it was checked: lean-qr 2.7.4, uqr 0.1.3, qrcode-generator 2.0.4 and
qrcode 1.5.4 each drew an SVG for an `otpauth://` link of 135 and of 218
characters at error correction M; @resvg/resvg-js 2.6.2 rendered it to
pixels at 400 px width and jsqr 1.4.0 decoded it.

Observed: all eight codes decoded to the exact input (QR versions 8 to 11).
All four are MIT and make no network calls. Browser bundle (min/gzip):
lean-qr 7.7/4.2 KB, no dependencies, ESM, own types, release 2026-09-07;
uqr 10.8/4.2 KB (before 1.0); qrcode-generator 20.9/7.6 KB; qrcode
24.9/9.7 KB, CommonJS only, pulls in yargs and pngjs, no own types. No
library uses inline `style=` attributes.

Consequence: if a QR code is wanted, lean-qr fits best:
`generate(uri, { minCorrectionLevel: correction.M })` and `toSvgPath(code)`
from `lean-qr/extras/svg`, rendered as `<svg viewBox="-4 -4 {size+8}
{size+8}"><path d=…/></svg>` in React (quiet zone of 4 modules; size it by
CSS, since `toSvgSource` sets width and height to the module count).
Keep the key and the link visible next to the code. A camera scan with a
real authenticator app was not tried. A hand-written encoder (Reed-Solomon,
version tables, masks) is not worth it.
