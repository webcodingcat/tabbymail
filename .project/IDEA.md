# IDEA: Tabbymail

## Idea

Tabbymail is a self-hosted, open-source mail system: mail programs that sync
their settings, mailboxes, signatures and keys through a central service. The
central service stores no mail and no user content it can read itself, and
offers user management. PGP and S/MIME keys and mail passwords are stored
there only in a form that the user alone can decrypt. All mail functionality
runs in the programs; the later webmailer is such a program with a server of
its own.

## Project type

Other: a central sync service (API and web interface) plus programs for the
users: a desktop app, a self-hosted webmailer and mobile apps.

## Problem

- Mailboxes, signatures, settings and keys have to be set up and maintained
  by hand on every device, and the devices drift apart.
- Existing webmailers and sync services store mail or passwords on a server
  the user has to trust.

## Goals

1. A new device is ready after signing in to the central service: mailboxes,
   signatures, settings, keys and mail passwords arrive by themselves.
2. The central service never holds mail, and never mail passwords or keys in
   readable form. Only the user can decrypt the synced data; the operator
   cannot.
3. Anyone can host the whole system themselves; it is open source.
4. The programs are full mail programs for daily use, including encrypting
   and signing with PGP and S/MIME.
5. Besides mail, calendars (CalDAV) and contacts (CardDAV) are supported.

## Scope of the first version

The central service and the desktop app. Calendar, webmailer, mobile apps and
contacts are not part of it.

### Central service: accounts and administration

- An administrator manages the users in a web interface. An account is
  created only through an invitation link the administrator creates (sent by
  mail or copied); the user sets the password, so the administrator never
  knows it. There is no self-registration.
- The user signs in with a freely chosen, fixed user name. Each account also
  has a contact e-mail address the user has access to; invitation, links and
  notifications go there. The user can change it in the web interface; the
  new address counts only after a link sent to it was confirmed, and the old
  one gets a notification.
- An administrator is a normal Tabbymail account with an additional right and
  can sync mail like any user. The first administrator is created by a
  command on the server; further ones are appointed by an administrator.
- The administrator can deactivate and delete accounts. A deactivated
  account cannot sign in; its devices get neither key nor data and open only
  offline with the password; the data at the service stays and the account
  can be activated again. Deleting removes the data at the service for good;
  devices keep their local data until the user signs out there.
- The last remaining administrator cannot be deleted, deactivated or demoted
  in the web interface.
- An installation serves a family, a club or a small company: up to a few
  hundred accounts.
- Every administrator task also exists as a command of the service on the
  server. Whoever can run commands there counts as administrator.
- Accounts have a password and an optional second factor, in the first
  version a code from an authenticator app. The one password signs in and
  decrypts.
- Users get a web interface for their own account: password, second factor,
  device list, locking. Whoever lost their only device can lock it from any
  browser.
- The service sends mail through a mail server the operator configures:
  invitations, "forgot password" links, and a notification after every
  recovery, every password change, every switching off of the second factor
  and every recovery link. Notifications contain no link that changes
  anything.
- The password can be changed only in the web interface of Tabbymail, not in
  the app or the webmailer. With the second factor switched on, changing the
  password requires it.
- A user who forgot the password can have a reset mail sent to their
  contact address; it contains a link to set a new password. With
  the second factor switched on, the link requires it, unless the user
  gives the recovery code.
- At account setup the user gets a recovery code once, to keep; neither the
  service nor the administrator can read it. Reset link plus recovery code:
  all synced data stays and all devices keep working. The code is valid
  once; a new one is shown after use, and the user can create a new one in
  the web interface at any time.
- Reset link without the recovery code: the account starts empty at the
  service. Signed-in devices are paused, not wiped; a paused device uploads
  its state again only after the user typed the new password on it, never by
  itself. The link alone never releases data. Details:
  `decisions/password-recovery.md`.
- There is one recovery code per account, for both cases: it keeps the
  data at a password reset and replaces a lost second factor. A user who
  lost the second factor signs in to the web interface with the password
  and the recovery code, gets a new recovery code and connects a new second
  factor before anything else; a reset with the recovery code also asks for
  a new second factor. Whoever lost the password, the second factor and the
  recovery code cannot reset; the administrator deletes the account and
  invites again, and a device cannot carry its data over into the new
  account (decided by the user).
- A device takes over a changed password by itself the next time it reaches
  the service; until then it still opens offline with the old password.

### Central service: synced data

- Stored encrypted and synced: mailbox definitions, signatures, app settings,
  the user's PGP and S/MIME keys, the public keys and certificates of
  recipients with the user's trust decisions, and mail passwords. The
  operator can read none of it.
- Accepted limit: the protection covers what is stored (database, backups,
  a curious operator). The password is typed into a web page the operator's
  server delivers; an operator who deliberately tampers with that page could
  capture it.
- Syncing the mail password can be switched off per mailbox; it is on by
  default. Without it every device asks for that password once itself.
- Not synced: mail.

### Central service: devices and locking

- The service keeps a list of the user's signed-in devices. At first sign-in
  a device gets a credential of its own that only identifies it, decrypts
  nothing and is useless on any other device. An entry carries the kind of
  program it stands for; the first version knows only the desktop app, and
  the sign-in of programs is laid out so that a registered webmailer can be
  added as a further kind without a rebuild.
- The user can lock a single device. A locked device gets no more data and
  deletes its local data the next time it reaches the service. The
  interfaces call this "Remove": a locked device no longer appears in the
  device list.

### Desktop app (Windows, Linux, macOS)

- Several mailboxes over IMAP/SMTP: reading, writing (plain text and
  formatted HTML mail), folders, attachments, search, signatures,
  notification on new mail.
- Encrypting, decrypting, signing and verifying with PGP and S/MIME, using
  the synced keys. Own PGP keys are generated or imported, S/MIME
  certificates imported; recipient keys come from received mail or by import.
- The first version supports only mailboxes that sign in with a password.
  The synced mailbox entry is laid out for several kinds of credentials from
  the start, so that OAuth can be added later without a rebuild.
- While writing, the app suggests recipient addresses from the mail stored
  on this device; nothing of that is synced.
- The app keeps mail locally so that reading and search also work offline;
  it lies behind the same lock as the other local data.
- An account at a central service is mandatory.
- Interface in German and English (also the web interfaces of the service).

### Desktop app: local data, offline use and signing out

- The local data of a device is closed with a lock that has two keys; neither
  lies open on the device.
- Service reachable: the app identifies itself as this device, the service
  hands out its key, and the app opens without asking. That key is unique per
  device and is not the device identification.
- Service not reachable: the app asks for the Tabbymail password at start,
  then works with the last synced state, without a time limit, and catches up
  later.
- The Tabbymail password is never stored on the device, not even encrypted.
- A locked device that stays offline does not open its local data (including
  the mail passwords) without the Tabbymail password. This holds by
  encryption, not by a rule the app merely follows.
- Accepted limits: between loss and locking, a device that is online opens
  without asking; then only the sign-in to the operating system protects.
  What was read before the lock stays read. A thief who knows the Tabbymail
  password opens the device offline.
- "Sign out from this computer" always works, also without the service and
  with a deleted or deactivated account: from the app menu, from the unlock
  screen and from the device list in the app (the entry of this device; for
  other devices the list offers locking). It deletes the local data and the device
  credential; afterwards another account can sign in. If the service was not
  reachable, a warning says that changes not yet sent are lost.

## Target vision (final scope)

The architecture is designed for this target vision; only the first version
is built for now.

- In this order: central service, desktop apps, calendar in the programs, a
  self-hosted webmailer, mobile apps, contacts. All programs share the same
  synced state. Appointments and contacts themselves stay with existing
  calendar and address book providers, like the mail; the central service
  syncs only the access settings.
- The webmailer is a mail program of its own with a server of its own:
  - What it stores (mail, search index, mail passwords) is encrypted so that
    only the user can open it.
  - At sign-in the browser unlocks with the user's password and gives the
    server only a key for this session; the server never sees the password.
  - During a session the server holds keys and mail passwords only in memory
    and does the work (fetching, search, PGP and S/MIME).
  - The session ends with signing out or after a time without activity;
    there is no "stay signed in", and without a session nothing runs.
  - A webmailer connects to a central service only after an administrator
    of that service registered it, and belongs to exactly one service; the
    administrator can remove it again. Both may run on the same machine.
  - The Tabbymail password is typed only on a page of the central service,
    never on a page the webmailer delivers.
  - Every running webmailer session is an entry in the user's device list;
    locking it ends the session at once. Details:
    `decisions/webmailer-relation.md`.
  - Accepted: during a session the operator of the webmailer can read mail,
    mail passwords and private keys. The central service still stores no
    mail and no search index.
- More interface languages beyond German and English.
- Signed installers before the final release.
- Stronger protection of a device's data: the device credential bound to the
  computer's TPM; an account setting that switches off starting without the
  service; an optional hardware key (for example a YubiKey) as second part of
  the offline password lock.

## Non-goals

- No mail server of its own: the system never receives, relays or hosts
  mail; it always uses existing mailboxes at any mail provider.
- No large hosted offering: the system is built for self-hosting, not as a
  service for the public run by large operators.
- No way for an administrator to get into a user's account or encrypted data
  alone.

## Possible later (neither goal nor ruled out)

- Automatic lookup of recipient keys in public directories.
- Notification on new mail on the mobile device while the app is closed.
- A second factor an administrator can make mandatory.
- Conversation view, several sender addresses per mailbox, local filter
  rules and text templates.
- Sign-in at mail providers without a password (OAuth, as Gmail and
  Microsoft 365 require) and protocols beyond IMAP/SMTP.
- Permanent access per mailbox in the webmailer, to switch on, for
  notifications and fetching in the background.
- An external database (PostgreSQL or MariaDB) for the central service, as
  the operator's choice besides the built-in one.
- Several accounts at the same time in the same app.
- A separate administrator sign-in apart from the user accounts.
- Signing in with the e-mail address instead of a user name.
- Sharing between accounts of one installation (a shared mailbox definition,
  an internal directory of public keys). Nothing is shared in the first
  version, but accounts are set up so that sharing can be added without
  converting every account.
- A synced list of collected recipient addresses for suggestions.
- Hardware keys or passkeys as second factor for signing in.

## Constraints

- No requirements for stack or tools; the stack is chosen in the spec. Only
  the part that derives the keys from the password and unlocks the synced
  data must also be able to run in a browser: already in the first version
  for the web interface (account setup, password change, recovery), later
  for the webmailer.
- Look and handling follow eM Client (Windows), Apple Mail (macOS) and
  Mailcraft (Windows, macOS, Linux); screen drafts are shown before
  implementation.
- The desktop app runs on Windows, Linux and macOS from the first version.
- The form of the UI-SPEC is chosen in the spec itself, not in a phase.

## Repository and publication

- Repository: public on GitHub in the organisation `webcodingcat` under
  AGPL-3.0.
- Publication: release artifacts on GitHub per version: installers of the
  desktop app for Windows, Linux and macOS and a container image of the
  central service. The installers are unsigned at first and updated by hand.

## Documentation

- End users: users of the app get a short guide per main workflow;
  self-hosters get an operation guide (installation, configuration, backup,
  update). Both grow with every phase.
- Developers: outside contributors work on the code; they get a README and a
  developer guide (structure, setup, tests, contribution rules).

## Success criterion

The central service runs from the published container image, set up
following the operation guide. On device A the user sets up mailboxes,
signatures and keys. On device B the user signs in to the central service and
can at once read and write encrypted mail, also to known recipients, without
entering anything else (for mailboxes whose password is synced). With the
service stopped, the app on device B opens after the Tabbymail password is
entered. After device B was locked, it does not open offline without the
Tabbymail password and deletes its local data as soon as it reaches the
service again. A look into the storage of the central service shows no mail
and no readable passwords or keys.

The administrator invites a second user, deactivates that account (its
device gets no more data) and deletes it. The user switches on the second
factor and signs in with it. After "forgot password" with the reset link and
the recovery code, all synced data is still there, the devices keep working,
and the notification arrives.

Automated tests run this walk-through on Windows, Linux and macOS with every
build. Before the first version is published, the user runs it by hand once,
so that each of the three systems is device B once and device A runs on a
different system each time; the administrator, second-factor and recovery
steps are done by hand once. And the user works with the desktop app on
macOS and Windows as their only mail program for two weeks without having to
fall back on another. Details: `decisions/success-criterion-systems.md`.

## In clarification

Nothing.

## Open for the SPEC

- Stack for the service, the desktop app and the later mobile and web
  programs.
- Encryption scheme for the synced data, the recovery code and the two-key
  lock of the local data; where the device credential is kept.
- Whether the app closes its local data again while running.
- Proving identity and deriving the decryption key stay separate internally,
  although one password does both in the first version.
- Handling of conflicts when two devices change the same entry (assumed: the
  later change wins).
- Length of the webmailer's inactivity time, and how long invitation and
  recovery links stay valid.
- For the webmailer milestone: whether a user can remove the data a
  webmailer stores for them from the web interface of the central service,
  and whether a user can switch off webmailer access for their own account.
