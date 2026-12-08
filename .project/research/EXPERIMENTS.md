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

- npm 11 and pnpm 12 do not run install scripts unless allowed. Without the
  install script of `electron` there is no `node_modules/electron/dist` and
  the app does not start; `esbuild` needs its script too. The workspace
  must allow both.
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
