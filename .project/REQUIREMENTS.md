# REQUIREMENTS: Tabbymail

One line per requirement: one checkable capability, its goal in IDEA.md, its
test level. IDs are a category prefix and a number; they never change and
are not reused.

Test levels: `unit` (checked in code), `e2e` (against the real environment
or a browser), `none` (wiring or configuration the tests around it cover),
`manual` (only what no test can judge; the user checks it).

`unit` includes tests that start the service in-process with an in-memory
database, and tests of the mail engine against the local test mail server:
both run in seconds and need no browser and no app window. `e2e` drives a
real browser or the real app windows and runs on Windows, Linux and macOS.

"The service" is the central service, "the app" the desktop app, "the web
interface" the pages the service delivers.

## Milestone 1

### Accounts and administration (`ACC`)

- ACC-01 An administrator can create an invitation for a user name and a contact address; the service mails the link and also shows it to copy (goal 3) [unit]
- ACC-02 An invited user can set up the account through the link by choosing a password (goal 3) [unit]
- ACC-03 No account can be created without a valid invitation (goal 3) [unit]
- ACC-04 An administrator can deactivate and reactivate an account; a deactivated account cannot sign in to the web interface (goal 2) [unit]
- ACC-05 An administrator can delete an account; everything the service stores for it is removed for good (goal 2) [unit]
- ACC-06 An administrator can grant and revoke the administrator right of an account (goal 3) [unit]
- ACC-07 The last remaining administrator cannot be deleted, deactivated or demoted in the web interface (goal 3) [unit]
- ACC-08 A user can change the contact address; the new one counts only after a link sent to it, valid 24 hours, was confirmed (goal 1) [unit]
- ACC-09 The web interface lists the accounts with their state and offers every administrator task: invite, deactivate, reactivate, delete, grant and revoke the administrator right (goal 3) [e2e]
- ACC-10 The web interface is available in German and English; it follows the browser language and the user can switch (goal 3) [unit]
- ACC-11 An invitation link works once and for 7 days (goal 3) [unit]
- ACC-12 When the contact address was changed, the old address gets a notification (goal 2) [unit]

### Server commands (`CLI`)

- CLI-01 A command on the server creates the first administrator and prints the invitation link (goal 3) [unit]
- CLI-02 Every administrator task of the web interface exists as a command on the server (goal 3) [unit]

### Sign-in and second factor (`AUTH`)

- AUTH-01 A user signs in to the web interface with user name and password; the password itself never reaches the service (goal 2) [unit]
- AUTH-02 A user can switch on a second factor (code from an authenticator app); signing in then requires a code (goal 2) [unit]
- AUTH-03 A user can switch the second factor off with the password and a current code (goal 2) [unit]
- AUTH-04 A user who lost the second factor signs in to the web interface with the password and the recovery code instead of the code; the old second factor ends, a new recovery code is shown, and the user has to connect a new second factor before anything else; until then no device can sign in (goal 2) [unit]
- AUTH-05 A user can change the password in the web interface with the old password, and the second factor if it is on; the synced data stays readable (goal 2) [unit]
- AUTH-06 Sign-in attempts are limited per account and per network address (goal 2) [unit]
- AUTH-07 A web session ends when the user signs out or after 30 minutes without activity (goal 2) [unit]
- AUTH-08 An unknown user name cannot be told from a wrong password (goal 2) [unit]
- AUTH-09 A password change ends all other web sessions of the account (goal 2) [unit]

### Recovery (`REC`)

- REC-01 At account setup the user is shown a recovery code once and has to confirm having saved it (goal 2) [e2e]
- REC-02 A user can have a reset link sent to the contact address; it works once and for 1 hour (goal 1) [unit]
- REC-03 With the reset link and the recovery code the user sets a new password, and all synced data stays readable (goal 1) [unit]
- REC-04 With the reset link alone the account starts empty at the service (goal 2) [unit]
- REC-05 With the second factor on, a reset with the recovery code needs no code of the second factor, which then has to be connected anew at the next sign-in; a reset without the recovery code requires the code of the second factor (goal 2) [unit]
- REC-06 A user can create a new recovery code in the web interface with the password, and the second factor if it is on; the old code expires (goal 2) [unit]
- REC-07 A paused device uploads its state only after the new password was typed on it (goal 1) [unit]
- REC-08 A recovery code works once; after every reset the web sessions end and a new recovery code is shown (goal 2) [unit]
- REC-09 After a reset with the recovery code the signed-in devices keep working without anything being entered on them (goal 1) [unit]
- REC-10 After a reset without the recovery code the signed-in devices are paused: they get no entries and send none (goal 2) [unit]
- REC-11 Of several paused devices the first to upload wins; the others take over its state (goal 1) [unit]

### Mail the service sends (`NOTE`)

- NOTE-01 The service sends its mail through a mail server the operator configures (goal 3) [unit]
- NOTE-02 The user gets a notification after every recovery, every password change, every switching off of the second factor and every reset link requested; a notification contains no link that changes anything (goal 2) [unit]
- NOTE-03 Mail from the service is written in the language of the account, German or English (goal 3) [unit]

### Synced data (`SYNC`)

- SYNC-01 The service stores, per account, entries of the kinds mailbox definition, signature, app setting, own key, recipient key with trust decision and mail password (goal 1) [unit]
- SYNC-02 The content of every entry is encrypted before it leaves the device; the storage of the service holds no readable name, address, password or key (goal 2) [unit]
- SYNC-03 If two devices change the same entry, the later change wins and all devices end with the same state (goal 1) [unit]
- SYNC-04 An entry deleted on one device disappears on the others (goal 1) [unit]
- SYNC-05 Syncing the mail password can be switched off per mailbox; it is on by default, and when off no password of that mailbox is at the service (goal 2) [unit]
- SYNC-06 No request to the service accepts or returns mail (goal 2) [unit]
- SYNC-07 A device that is online gets a change made on another device within 5 seconds (goal 1) [unit]
- SYNC-08 Changes made while the service was not reachable are sent at the next contact (goal 1) [unit]
- SYNC-09 The service hands an authenticated device every change since the state the device has (goal 1) [unit]

### Devices and locking (`DEV`)

- DEV-01 The first sign-in of the app registers a device with a name, its kind of program and a credential of its own, which only identifies it (goal 1) [unit]
- DEV-02 The user sees the signed-in devices with name, kind, first sign-in and last contact in the web interface and in the app (goal 1) [e2e]
- DEV-03 The user can lock a single device in the web interface with "Remove"; a locked device gets no key and no data and no longer appears in the device list (goal 2) [unit]
- DEV-04 A locked device deletes its local data and its credential the next time it reaches the service (goal 2) [unit]
- DEV-05 The service refuses a sign-in for a kind of program it does not know (goal 2) [unit]
- DEV-06 The user can lock other devices with "Remove" from the device list in the app (goal 2) [unit]
- DEV-07 The devices of a deactivated account get neither key nor data (goal 2) [unit]
- DEV-08 Deleting an account removes its devices and synced entries at the service; its devices keep their local data until the user signs out there (goal 2) [unit]

### Local data of the app (`LOCK`)

- LOCK-01 With the service reachable, the app opens its local data without asking for anything (goal 1) [e2e]
- LOCK-02 With the service not reachable, the app opens after the Tabbymail password was entered and works with the last synced state without a time limit (goal 4) [unit]
- LOCK-03 The local data (mail, search index, keys, mail passwords) cannot be opened with what is stored on the device alone, and the Tabbymail password is nowhere on the device (goal 2) [unit]
- LOCK-04 A device takes over a changed password the next time it reaches the service; until then it opens offline with the old one (goal 1) [unit]
- LOCK-05 "Sign out from this computer" deletes the local data and the credential, also without the service and with a deleted or deactivated account; afterwards another account can sign in (goal 2) [unit]
- LOCK-06 The device of a deactivated account opens only offline with the password (goal 2) [unit]
- LOCK-07 "Sign out from this computer" is offered in the app menu, on the unlock screen and at this device's entry in the device list (goal 2) [e2e]
- LOCK-08 Signing out while changes were not sent yet warns that they are lost (goal 1) [unit]

### Mailboxes (`MBOX`)

- MBOX-01 The user can add a mailbox with its IMAP and SMTP server and a password; the app checks the connection before saving (goal 4) [unit]
- MBOX-02 The app shows several mailboxes side by side, each with its folders (goal 4) [unit]
- MBOX-03 A mailbox set up on one device is usable on another after signing in there, without entering anything else when its password is synced (goal 1) [unit]
- MBOX-04 For a mailbox whose password is not synced, each device asks for it once and keeps it in its local data (goal 2) [unit]
- MBOX-05 The app fetches new mail in the background and keeps read state, flags, moves and deletions in step with the mail server in both directions (goal 4) [unit]
- MBOX-06 The user can create, rename and delete folders (goal 4) [unit]
- MBOX-07 The app raises a system notification for new mail in an inbox (goal 4) [unit]
- MBOX-08 The mailbox entry names its kind of credential, and an entry with a kind this version does not know is kept unchanged (goal 4) [unit]

### Reading (`MSG`)

- MSG-01 The user can read plain-text and HTML mail; HTML mail runs no script and loads nothing from the network until the user allows it for that mail (goal 4) [e2e]
- MSG-02 The user can see, open and save attachments (goal 4) [unit]
- MSG-03 Mail that was fetched can be read while offline (goal 4) [unit]
- MSG-04 The user can search the mail on the device by sender, recipient, subject and text, also offline (goal 4) [unit]

### Writing (`COMP`)

- COMP-01 The user can write and send plain-text mail and formatted HTML mail, the latter with a plain-text alternative (goal 4) [unit]
- COMP-02 The user can reply, reply to all and forward, with the original quoted (goal 4) [unit]
- COMP-03 The user can attach files (goal 4) [unit]
- COMP-04 The user can create and edit signatures and choose one per mailbox; it is inserted in new mail and synced (goal 1) [unit]
- COMP-05 A mail being written is saved as a draft in the mailbox, and a sent mail is filed in its Sent folder (goal 4) [unit]
- COMP-06 While writing, the app suggests recipient addresses from the mail on this device (goal 4) [unit]

### Encryption and signatures (`CRY`)

- CRY-01 The user can generate an own PGP key or import one (goal 4) [unit]
- CRY-02 The user can import an own S/MIME certificate with its private key from a PKCS #12 file (goal 4) [unit]
- CRY-03 Own keys and known recipient keys set up on one device can be used on another after signing in there, without importing anything (goal 1) [unit]
- CRY-04 Recipient keys and certificates are taken from received mail or imported; the user decides per key whether to trust it (goal 4) [unit]
- CRY-05 The user can sign and encrypt outgoing mail with PGP; while writing, the app says whether every recipient can receive it encrypted (goal 4) [unit]
- CRY-06 The user can sign and encrypt outgoing mail with S/MIME, with the same indication (goal 4) [unit]
- CRY-07 The app decrypts incoming PGP mail and verifies PGP signatures, and shows the result with the mail (goal 4) [unit]
- CRY-08 The app decrypts incoming S/MIME mail and verifies S/MIME signatures, and shows the result with the mail (goal 4) [unit]
- CRY-09 Mail signed or encrypted by the app is accepted by GnuPG and OpenSSL, and mail produced by them is accepted by the app (goal 4) [unit]

### App (`APP`)

- APP-01 The app builds from one code base into an installer each for Windows, Linux and macOS, and the installed app starts (goal 4) [e2e]
- APP-02 The interface of the app is available in German and English; it follows the system language and the user can switch (goal 4) [unit]
- APP-03 App settings are synced between the devices of an account (goal 1) [unit]
- APP-04 Look and handling follow UI-SPEC.md and the screen drafts the user approved (goal 4) [manual]
- APP-05 The app starts with the sign-in to a central service; nothing else can be used without it (goal 1) [e2e]

### Operation and release (`OPS`)

- OPS-01 The service runs from its container image with one data folder and is configured through environment variables (goal 3) [e2e]
- OPS-02 The service answers a health request that says whether it can reach its database (goal 3) [unit]
- OPS-03 A release workflow builds the three installers and the container image from a version tag and attaches the installers to the release of that tag (goal 3) [manual]
- OPS-04 An automated test runs the walk-through of the success criterion with every build on Windows, Linux and macOS: set up mailbox, signature and keys on device A, sign in on device B and read and write encrypted mail there, open B with the service stopped, lock B, see its local data deleted, and find no mail and no readable password or key in the storage of the service (goals 1, 2, 4) [e2e]

### Acceptance (`ACPT`)

Checked once by the user before the first version is published.

- ACPT-01 The walk-through of the success criterion passes by hand, so that each of Windows, Linux and macOS is the second device once and the first device runs on a different system each time (goals 1, 2, 4) [manual]
- ACPT-02 Inviting, deactivating and deleting a second user, the second factor, and recovery with reset link and recovery code work by hand with real mail delivery (goals 1, 2, 3) [manual]
- ACPT-03 The user works with the app on macOS and Windows as the only mail program for two weeks without falling back on another (goal 4) [manual]

### Documentation (`DOC`)

They hold at the close of every phase, measured against what is built so
far, and belong to no single phase.

- DOC-01 Every command and option the server program lists in its help is described in docs/operations/commands.md (goal 3) [unit]
- DOC-02 Every configuration variable the service reads is described in docs/operations/configuration.md, and every variable described there is read (goal 3) [unit]
- DOC-03 Every relative link in README.md, CONTRIBUTING.md and docs/ resolves (goal 3) [unit]
- DOC-04 Every view the user guide names exists under "Views" in UI-SPEC.md (goal 4) [unit]
- DOC-05 The documents SPEC.md lists under "Documentation" exist: a user guide page per main workflow that is built, the pages installation, configuration, commands, backup and update of the operation guide, README.md, CONTRIBUTING.md and the developer guide (goal 3) [unit]

## Later

What the target vision in IDEA.md will need, not built yet. No test level
until a milestone takes it in.

- CAL-01 Calendars in the programs over CalDAV; the service syncs only the access settings (goal 5)
- CON-01 Contacts in the programs over CardDAV; the service syncs only the access settings (goal 5)
- WEBM-01 An administrator can register and remove a webmailer in the web interface and by a server command
- WEBM-02 A user signs in to a registered webmailer on a page of the central service; the webmailer's server gets only a key for this session
- WEBM-03 Every webmailer session is an entry in the device list; locking it ends the session at once
- WEBM-04 The webmailer stores mail, search index and mail passwords so that only the user can open them, and ends a session after a time without activity
- MOB-01 Mobile apps for iOS and Android share the synced state
- APP-06 More interface languages
- APP-07 Signed installers
- LOCK-09 Device credential bound to the computer's TPM
- LOCK-10 An account setting that switches off starting without the service
- LOCK-11 An optional hardware key as second part of the offline lock

## Out of scope

| What | Why |
|------|-----|
| Receiving, relaying or hosting mail | Non-goal "no mail server of its own" |
| Self-registration | IDEA.md: accounts only through an invitation |
| A way for an administrator to set a password or read synced data | Non-goal "no way for an administrator to get into a user's account" |
| Changing the Tabbymail password in the app | IDEA.md: only in the web interface |
| Mailboxes that sign in with OAuth, protocols beyond IMAP/SMTP | "Possible later"; the first version supports password mailboxes only |
| Several Tabbymail accounts in one app at the same time | "Possible later" |
| Conversation view, several sender addresses per mailbox, filter rules, text templates | "Possible later" |
| Lookup of recipient keys in public directories | "Possible later" |
| An external database for the service | "Possible later"; the first version uses the built-in one |
| Sharing between accounts | "Possible later"; the accounts are prepared for it |
| Automatic updates of the app | IDEA.md: installers are updated by hand at first |
| Operation for many organisations on one installation | Non-goal "no large hosted offering" |

## Coverage

| Requirement | Phase | Done |
|-------------|-------|------|
| ACC-01 | 03 | |
| ACC-02 | 03 | |
| ACC-03 | 03 | |
| ACC-04 | 03 | |
| ACC-05 | 03 | |
| ACC-06 | 03 | |
| ACC-07 | 03 | |
| ACC-08 | 05 | |
| ACC-09 | 03 | |
| ACC-10 | 02 | |
| ACC-11 | 03 | |
| ACC-12 | 05 | |
| CLI-01 | 03 | |
| CLI-02 | 03 | |
| AUTH-01 | 03 | |
| AUTH-02 | 05 | |
| AUTH-03 | 05 | |
| AUTH-04 | 05 | |
| AUTH-05 | 05 | |
| AUTH-06 | 03 | |
| AUTH-07 | 03 | |
| AUTH-08 | 03 | |
| AUTH-09 | 05 | |
| REC-01 | 03 | |
| REC-02 | 05 | |
| REC-03 | 05 | |
| REC-04 | 05 | |
| REC-05 | 05 | |
| REC-06 | 05 | |
| REC-07 | 06 | |
| REC-08 | 05 | |
| REC-09 | 05 | |
| REC-10 | 05 | |
| REC-11 | 06 | |
| NOTE-01 | 03 | |
| NOTE-02 | 05 | |
| NOTE-03 | 03 | |
| SYNC-01 | 04 | |
| SYNC-02 | 04 | |
| SYNC-03 | 04 | |
| SYNC-04 | 04 | |
| SYNC-05 | 07 | |
| SYNC-06 | 04 | |
| SYNC-07 | 04 | |
| SYNC-08 | 06 | |
| SYNC-09 | 04 | |
| DEV-01 | 04 | |
| DEV-02 | 06 | |
| DEV-03 | 04 | |
| DEV-04 | 06 | |
| DEV-05 | 04 | |
| DEV-06 | 06 | |
| DEV-07 | 04 | |
| DEV-08 | 04 | |
| LOCK-01 | 06 | |
| LOCK-02 | 06 | |
| LOCK-03 | 06 | |
| LOCK-04 | 06 | |
| LOCK-05 | 06 | |
| LOCK-06 | 06 | |
| LOCK-07 | 06 | |
| LOCK-08 | 06 | |
| MBOX-01 | 07 | |
| MBOX-02 | 07 | |
| MBOX-03 | 07 | |
| MBOX-04 | 07 | |
| MBOX-05 | 07 | |
| MBOX-06 | 07 | |
| MBOX-07 | 07 | |
| MBOX-08 | 07 | |
| MSG-01 | 07 | |
| MSG-02 | 07 | |
| MSG-03 | 07 | |
| MSG-04 | 07 | |
| COMP-01 | 08 | |
| COMP-02 | 08 | |
| COMP-03 | 08 | |
| COMP-04 | 08 | |
| COMP-05 | 08 | |
| COMP-06 | 08 | |
| CRY-01 | 09 | |
| CRY-02 | 09 | |
| CRY-03 | 09 | |
| CRY-04 | 09 | |
| CRY-05 | 09 | |
| CRY-06 | 09 | |
| CRY-07 | 09 | |
| CRY-08 | 09 | |
| CRY-09 | 09 | |
| APP-01 | 01 | yes |
| APP-02 | 02 | |
| APP-03 | 06 | |
| APP-04 | 02 | |
| APP-05 | 06 | |
| OPS-01 | 10 | |
| OPS-02 | 01 | yes |
| OPS-03 | 10 | |
| OPS-04 | 10 | |
| ACPT-01 | 10 | |
| ACPT-02 | 10 | |
| ACPT-03 | 10 | |
