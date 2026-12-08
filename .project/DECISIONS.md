# DECISIONS

Every decision Claude takes without asking, and every assumption, is recorded
here, as long as it holds. Newest entries first.

Format:

## <date> <short title>

- Type: decision | assumption | change | approval
- Phase: idea | spec | phase <id> | change | feedback | upgrade
- What: <one sentence>
- Why: <one sentence>
- Cost of change: low | medium | high
- Replaces: <date> <title of the earlier entry>   (only if it replaces one)

The cost is high when a later change needs a migration or breaks something
others already use: data schema, file and save formats, public URLs and
interfaces, authentication. Claude never takes such decisions alone. They are
taken with the approval of the spec or by an answer from the user.

An entry that revokes or changes an earlier one states in full what holds
now, names the earlier entry under `Replaces:`, and the earlier entry is
deleted, so this file holds only what is valid.

Keep entries short and their titles telling: phases find the entries
they need by their titles and do not read this file in full. Details belong
in ARCHITECTURE.md or the plan.

## 2026-12-08 Contact address change: atomic confirm and failed mail

- Type: decision
- Phase: phase 05
- What: Confirm marks the link used in one conditional UPDATE inside the transaction that sets the address; a request voids the waiting change, stores the new one and deletes it again with 503 `mail_unavailable` if the mail cannot be handed over or no mail server is configured; the same address is compared case-insensitively.
- Why: One-time links must hold against parallel requests, and nothing may wait for a mail that was never sent.
- Cost of change: low

## 2026-12-08 Pending address notice only in the requesting browser

- Type: decision
- Phase: phase 05
- What: The "waiting for confirmation" notice in My account shows only in the browser session that asked and is gone after a reload, and the contact address appears only in its own section.
- Why: `GET /me` carries no pending address; showing it always would need a new API field.
- Cost of change: low

## 2026-12-08 Reset link attempts are reserved atomically

- Type: decision
- Phase: phase 05
- What: Every proof or code check on a reset link first reserves an attempt with one conditional UPDATE (unused, not expired, fewer than 5) and gives it back on success; no row means 404 `invalid_reset_link`.
- Why: Parallel requests must not get more than 5 guesses per link.
- Cost of change: low

## 2026-12-08 Reset link attempts count only against the link

- Type: decision
- Phase: phase 05
- What: Wrong proofs or codes on a reset link count against the link's 5 attempts, not the sign-in limits; a missing proof in mode keep counts as wrong, and mode empty refuses a request without the sharing pair before checking the code.
- Why: The link has its own limit, and a malformed request must not use up a code.
- Cost of change: low

## 2026-12-08 Reset mail failure keeps the token

- Type: decision
- Phase: phase 05
- What: If the reset mail cannot be handed over, the error code is logged and the request still answers 204; without a mailer nothing is stored or sent.
- Why: The page must not reveal whether an account exists.
- Cost of change: low

## 2026-12-08 Pending recovery sign-in holds all web sessions

- Type: decision
- Phase: phase 05
- What: While a new second factor must be connected, every web session of the account, not only the recovery session, is held at the setup guard; another session opened with the recovery code keeps its own recovery-code step.
- Why: The setup step belongs to the account; the recovery-code step to the session that stored it.
- Cost of change: low

## 2026-12-08 Sign-in code rules

- Type: decision
- Phase: phase 05
- What: While a recovery sign-in is open, a sign-in with only a `totp` gets 401 `second_factor_required`; a `totp` or `recoveryProof` sent when neither is needed is ignored; a malformed one is 400 `validation_error`.
- Why: Only the recovery code may finish an open recovery.
- Cost of change: low

## 2026-12-08 Re-check in My account apart from sign-in

- Type: decision
- Phase: phase 05
- What: Password change, new recovery code and switching off re-check password and code in account-security.ts against the same sign-in limits; switching off an already-off factor is 409 `second_factor_off` before any check.
- Why: `verifySignIn` refuses an open recovery, but a new recovery code must work during setup.
- Cost of change: low

## 2026-12-08 Paused check order

- Type: decision
- Phase: phase 05
- What: A paused device is refused after the unknown, locked and deactivated checks.
- Why: The order ARCHITECTURE.md gives for device checks.
- Cost of change: low

## 2026-12-08 Recovery sign-in keeps the password in memory

- Type: decision
- Phase: phase 05
- What: The web page keeps the sign-in password in memory until the new recovery code is stored; after a reload it asks again.
- Why: Preparing the new recovery code needs the password.
- Cost of change: low

## 2026-12-08 Web error texts beyond the drafts

- Type: decision
- Phase: phase 05
- What: The web interface adds texts for a wrong code (`entry.signIn.wrongCode`), an unfinished recovery (`entry.signIn.recoveryNeeded`), a wrong password or code in My account and a changed password, and shows 429 as "too many attempts" everywhere.
- Why: The drafts have no text for these answers, and a general error would mislead.
- Cost of change: low

## 2026-12-08 QR code always black on white

- Type: decision
- Phase: phase 05
- What: The QR code is drawn black on white at 160 px regardless of the theme.
- Why: Authenticator apps must scan it in dark mode too.
- Cost of change: low

## 2026-12-08 Switching off the second factor without a dialog

- Type: decision
- Phase: phase 05
- What: Switching off asks for password and code but no confirmation dialog.
- Why: The draft has none and both secrets are already required.
- Cost of change: low

## 2026-12-08 Notification time in UTC

- Type: decision
- Phase: phase 05
- What: Notification mails give the time of the event as `YYYY-MM-DD HH:MM UTC` in both languages.
- Why: The account stores no time zone.
- Cost of change: low

## 2026-12-08 Notifier logs missing mailer and unknown errors by code

- Type: decision
- Phase: phase 05
- What: Without a mailer the notifier logs `mail_not_configured`; an error that is not a MailError is logged as `EUNKNOWN`.
- Why: Mail errors carry only a code.
- Cost of change: low

## 2026-12-08 A new second-factor secret starts without a used step

- Type: decision
- Phase: phase 05
- What: `start` and `drop` clear `totp_last_step`, and `confirm` stores the step of the confirming code.
- Why: The step of an old secret means nothing for a new one, and each code works once.
- Cost of change: low

## 2026-12-08 Error codes of second factor, reset and address change

- Type: decision
- Phase: phase 05
- What: The service answers 401 `second_factor_required`, 403 `second_factor_setup_required` and `device_paused`, 400 `invalid_code` and `same_address`, 404 `invalid_reset_link` and `invalid_address_link`, 409 `second_factor_active` and `second_factor_off`, 503 `mail_unavailable`.
- Why: Clients match on codes; a wrong confirmation code is 400 because the web interface reads 401 as an ended session.
- Cost of change: medium

## 2026-12-08 GET /me reports second factor and open recovery steps

- Type: decision
- Phase: phase 05
- What: `GET /me` adds `secondFactorOn` and `requiredSteps`, and `POST /contact-address/confirm` answers `{ address }`.
- Why: The web interface must know what a recovery session still has to do, and the draft shows the confirmed address.
- Cost of change: medium

## 2026-12-08 Migration 0003 for recovery data

- Type: decision
- Phase: phase 05
- What: Migration `0003_recovery` adds `reset_tokens.failed_attempts`, `address_changes.new_address`, and the account columns `totp_last_step` and `recovery_sign_in_open`; the reset mail limit is counted from `reset_tokens` rows.
- Why: It follows the approved schema, the single-use rule for codes and answer Q4, and the limit survives a restart.
- Cost of change: high

## 2026-12-08 Recovery session guard

- Type: decision
- Phase: phase 05
- What: `requireSession` takes an option `duringSetup` with an allow list (GET /me, GET /me/keys, recovery code, starting and confirming the second factor, language, logout); the session flag ends when the new recovery code is stored, the account flags when a new second factor is confirmed.
- Why: One guard keeps the rule in one place.
- Cost of change: low

## 2026-12-08 Code checks in My account count as failed sign-ins

- Type: decision
- Phase: phase 05
- What: A wrong password or code at password change, new recovery code or switching off the second factor counts against the per-name sign-in limits.
- Why: Otherwise these routes would allow guessing without a limit.
- Cost of change: low

## 2026-12-08 Key preparation in core account-keys

- Type: decision
- Phase: phase 05
- What: Key preparation for password change, new recovery code, reset and recovery sign-in lives in `packages/core/src/account-keys.ts`, run by the web worker; `WrongSecretError` reports a wrong old secret before any request.
- Why: ServiceClient stays a thin set of calls.
- Cost of change: low

## 2026-12-08 Paused devices reach only their session route

- Type: decision
- Phase: phase 05
- What: A paused device may call only `GET /device/session`; resuming and device sign-out follow in phase 06.
- Why: Resuming belongs to the app (REC-07, REC-11).
- Cost of change: low

## 2026-12-08 Readability after recovery tested with real crypto once

- Type: decision
- Phase: phase 05
- What: AUTH-05, REC-03 and REC-09 are tested once in testkit with real crypto against a listening service; service tests check only what is stored and answered.
- Why: Real key derivation is slow and needed only to prove readability.
- Cost of change: low

## 2026-12-08 QR code for the second factor (Q2)

- Type: change
- Phase: phase 05
- What: The web interface draws the QR code of the `otpauth://` link with lean-qr 2.7 as SVG and shows key and link beside it.
- Why: The user chose it (Q2), as in the approved draft; E18 shows it decodes.
- Cost of change: low

## 2026-12-08 Reset link mail is its own notice (Q3)

- Type: change
- Phase: phase 05
- What: A requested reset link sends only the mail with the link, which also says that a reset was requested and that it can be ignored.
- Why: The user chose it (Q3) over a second mail without a link.
- Cost of change: low

## 2026-12-08 Unfinished recovery sign-in asks for the recovery code again (Q4)

- Type: change
- Phase: phase 05
- What: A sign-in with the recovery code sets "recovery sign-in open" until a new second factor is connected; meanwhile every sign-in needs the recovery code, while after a reset with the code the new password alone is enough.
- Why: The user chose it (Q4) so that the password alone cannot connect a stranger's authenticator app.
- Cost of change: high

## 2026-12-08 Only the latest reset link works

- Type: assumption
- Phase: phase 05
- What: A new reset link makes earlier ones invalid; the latest works once and for one hour.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Reset request reveals no account

- Type: assumption
- Phase: phase 05
- What: For an unknown, invited or deactivated account a reset request sends nothing, and the page always gives the same answer.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Reset mails limited per account

- Type: assumption
- Phase: phase 05
- What: At most 3 reset mails per account per hour; further requests get the same answer and send nothing.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Wrong codes end a reset link

- Type: assumption
- Phase: phase 05
- What: After 5 wrong recovery or second-factor codes on one reset link the link stops working.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Wrong second-factor code counts as failed sign-in

- Type: assumption
- Phase: phase 05
- What: A wrong second-factor code at sign-in counts under the existing sign-in limits.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Authenticator entry label

- Type: assumption
- Phase: phase 05
- What: The authenticator app shows issuer "Tabbymail" and the label "<user name> (<server host>)".
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Second factor is on only after a confirmed code

- Type: assumption
- Phase: phase 05
- What: Switching on again before confirming replaces the unconfirmed key; the second factor is on only after a correct code.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Each second-factor code works once

- Type: assumption
- Phase: phase 05
- What: A code used once is refused again, also for a password change in the same 30 seconds.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Confirming the new recovery code

- Type: assumption
- Phase: phase 05
- What: After a recovery sign-in the user confirms the new code by ticking the box and typing its last group; after a reset it is only shown, then sign-in follows.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Contact address change without password

- Type: assumption
- Phase: phase 05
- What: Changing the contact address needs no password; a new request replaces a waiting one, and the current address is refused.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Address confirmation link without sign-in

- Type: assumption
- Phase: phase 05
- What: The confirmation link works without a session; the old address is notified when the new one is confirmed.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Failed confirmation mail leaves nothing waiting

- Type: assumption
- Phase: phase 05
- What: If the confirmation mail cannot be sent, the page says so and no change waits.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Failed notification does not fail the action

- Type: assumption
- Phase: phase 05
- What: If a notification mail cannot be sent, the action still succeeds and only the error code is logged.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Which events send a notification

- Type: assumption
- Phase: phase 05
- What: Password change, switching off the second factor, sign-in with the recovery code and both kinds of reset notify; switching on the second factor and a new recovery code do not.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Notification mail content

- Type: assumption
- Phase: phase 05
- What: Notifications are short and impersonal: what happened, when, and what to do if it was not the user, without links.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Reset without recovery code keeps the second factor

- Type: assumption
- Phase: phase 05
- What: After a reset without the recovery code the second factor stays as it was and connected devices are paused at once.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 Paused devices resume in phase 06

- Type: assumption
- Phase: phase 05
- What: Resuming paused devices with the new password comes with the app in phase 06 (REC-07, REC-11); until then they stay paused.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 User guide pages for recovery and My account

- Type: assumption
- Phase: phase 05
- What: The user guide gets a page "Forgot the password" and a page on My account.
- Why: Accepted without a reply at the start of phase 05.
- Cost of change: low

## 2026-12-08 SyncClient retries once after a network failure

- Type: decision
- Phase: phase 04
- What: When a sync round fails on the network, `SyncClient` runs push and pull once more; pushing twice is safe because the service overwrites the entry.
- Why: After a service restart the first request on an old kept-alive connection fails with a reset.
- Cost of change: low

## 2026-12-08 Undecryptable entries stop the sync round

- Type: decision
- Phase: phase 04
- What: If a pulled entry cannot be decrypted, `syncNow` throws and leaves the store untouched.
- Why: Applying part of a round would skip the entry for good.
- Cost of change: low

## 2026-12-08 Sync routes check the device before reading the body

- Type: decision
- Phase: phase 04
- What: The sync routes check the device bearer in `onRequest`, so a 4 MiB upload from an unknown device is never parsed.
- Why: Refusing early spares memory and time for requests that will fail anyway.
- Cost of change: low

## 2026-12-08 Web and device sign-in share one check

- Type: decision
- Phase: phase 04
- What: Web login and `POST /devices` use one sign-in check (limits, authKey, deactivated account); an unknown device kind is refused before it counts as an attempt.
- Why: One copy of the check cannot diverge; a malformed request is no guess.
- Cost of change: low

## 2026-12-08 Device credential hash over the raw bytes

- Type: decision
- Phase: phase 04
- What: The service stores SHA-256 of the 32 raw credential bytes, not of their Base64url text.
- Why: Hashing the raw secret is the plain form; changing it later invalidates registered devices.
- Cost of change: medium

## 2026-12-08 Device event reader skips unknown events

- Type: decision
- Phase: phase 04
- What: `DeviceClient.events()` is an async generator; any received chunk counts as activity; unknown event types and invalid event data are skipped.
- Why: Outside input must not stop the stream, and any traffic proves the connection alive.
- Cost of change: low

## 2026-12-08 decryptItem checks the content shape

- Type: decision
- Phase: phase 04
- What: `decryptItem` also throws when the decrypted JSON is not an object with a numeric `schema`.
- Why: Callers always get a valid `ItemContent`.
- Cost of change: low

## 2026-12-08 Device answers carry the account id

- Type: decision
- Phase: phase 04
- What: `POST /devices` and `GET /device/session` also return `accountId`, which a device needs as associated data of every sync entry.
- Why: The documented shapes lacked it; adding a field breaks no caller.
- Cost of change: medium

## 2026-12-08 My devices shows the program kind, not the system

- Type: decision
- Phase: phase 04
- What: The page "My devices" shows the kind of program as "Desktop app" instead of the operating system shown in the draft.
- Why: The API records only the kind `desktop`; a later phase can add a system field.
- Cost of change: low

## 2026-12-08 One device check and one stream hub in the service

- Type: decision
- Phase: phase 04
- What: `requireDevice`/`deviceRefusal` check every device route and the heartbeat recheck, and an `EventHub` holds the open streams; only the web routes pass its `endAccount` to the administration, so server commands rely on the recheck.
- Why: Shared logic in one place each; server commands run in another process.
- Cost of change: low

## 2026-12-08 Core clients share one HTTP layer

- Type: decision
- Phase: phase 04
- What: `ServiceClient` and `DeviceClient` use one fetch wrapper and error mapping in core; `ServiceClient` keeps its public shape.
- Why: The error mapping must not diverge between the two clients.
- Cost of change: low

## 2026-12-08 Device registration returns the account key

- Type: decision
- Phase: phase 04
- What: `DeviceClient.register` derives authKey and key-encryption key in one derivation and returns the unwrapped account key too.
- Why: Phase 06's engine gets everything from one call and one slow derivation.
- Cost of change: low

## 2026-12-08 Sync store interface with a memory store

- Type: decision
- Phase: phase 04
- What: `SyncClient` works over a `SyncStore` interface with `MemorySyncStore` in core; a pull never overwrites an entry with a pending local change, and push runs before pull.
- Why: The engine's SQLite store follows in phase 06; local changes must not be lost.
- Cost of change: low

## 2026-12-08 Configurable heartbeat interval

- Type: decision
- Phase: phase 04
- What: `buildServer` takes `heartbeatMs` (default 25 000) so tests can check heartbeat and recheck with short values.
- Why: Time limits are tested with short values.
- Cost of change: low

## 2026-12-08 Two-device sync tests live in testkit

- Type: decision
- Phase: phase 04
- What: The tests with two real sync clients against a listening service live in the testkit package.
- Why: Core may not depend on the service.
- Cost of change: low

## 2026-12-08 How SYNC-06 is tested

- Type: decision
- Phase: phase 04
- What: SYNC-06 is tested as the exact list of API routes the service registers, none for mail, plus the entry and upload size limits.
- Why: A route list proves no mail data can reach the service.
- Cost of change: low

## 2026-12-08 User guide page for removing a device

- Type: decision
- Phase: phase 04
- What: The user guide page for removing a device is `docs/user/remove-a-device.md`, named after the interface term "Remove".
- Why: Pages are named after the visible term.
- Cost of change: low

## 2026-12-08 Phase 04 builds the service side of sync, not the app

- Type: assumption
- Phase: phase 04
- What: This phase builds the service and the shared sync logic in core, checked by tests acting as two devices; app sign-in and device views follow in phase 06.
- Why: The roadmap puts the app's sign-in, lock and device list into phase 06.
- Cost of change: low

## 2026-12-08 My devices page in the web interface

- Type: assumption
- Phase: phase 04
- What: The web interface lists signed-in devices with name, kind, first sign-in and last contact, newest contact first, with "Remove" behind a confirmation dialog, as in the approved draft.
- Why: UI-SPEC.md and the approved draft define the view.
- Cost of change: low

## 2026-12-08 Live sync connection ends on removal, deactivation and deletion

- Type: assumption
- Phase: phase 04
- What: A removed device, or one of an account deactivated or deleted in the web interface, loses its live connection at once; after a server command it ends within about 30 s, and every further request is refused at once.
- Why: Server commands run in a separate process, so the service notices them at its next periodic check.
- Cost of change: low

## 2026-12-08 Live connection heartbeat and reconnect

- Type: assumption
- Phase: phase 04
- What: The service sends a heartbeat every 25 s on the live connection; a device reconnects after 1 s, backing off to 30 s, and fetches what it missed.
- Why: Node's fetch ends a silent body after 300 s and proxies cut idle connections (E17).
- Cost of change: low

## 2026-12-08 Deactivated accounts keep their devices

- Type: assumption
- Phase: phase 04
- What: Devices of a deactivated account stay registered and continue without a new sign-in after reactivation.
- Why: Deactivation is meant to be reversible without effort for the user.
- Cost of change: medium

## 2026-12-08 Device sign-in shares the sign-in attempt limits

- Type: assumption
- Phase: phase 04
- What: Signing in a device counts against the same attempt limits as web sign-in, per user name and per network address.
- Why: One limit per name and address is what protects against guessing.
- Cost of change: low

## 2026-12-08 Size limits for devices and sync entries

- Type: assumption
- Phase: phase 04
- What: A device name has at most 100 characters, one encrypted sync entry at most 256 KiB, one upload at most 4 MiB.
- Why: Enough for a signature with a small image while bounding memory per request.
- Cost of change: medium

## 2026-12-08 Deleted sync entries leave a marker

- Type: assumption
- Phase: phase 04
- What: A deleted entry leaves a content-free marker at the service until the account is deleted, so offline devices learn of the deletion.
- Why: Without it a device that was offline would never remove the entry.
- Cost of change: high

## 2026-12-08 Last contact of a device

- Type: assumption
- Phase: phase 04
- What: A device's last contact is updated by its requests at most once a minute, and an open live connection counts as contact.
- Why: Writing on every request would load the database for no visible gain.
- Cost of change: low

## 2026-12-08 Service uses DEFAULT_KDF from core

- Type: decision
- Phase: phase 03
- What: The service imports `DEFAULT_KDF` from core at runtime for the fake prelogin answer to unknown names.
- Why: The fake answer must match the real defaults, or unknown names become detectable (AUTH-08).
- Cost of change: low

## 2026-12-08 Truthful server command results

- Type: decision
- Phase: phase 03
- What: `deactivate` on an invited account and `reactivate` on an account that is not deactivated change nothing, say so on stderr and exit 1; the web routes still answer 204.
- Why: The commands printed success although nothing changed.
- Cost of change: low

## 2026-12-08 Administration page reloads after each change

- Type: decision
- Phase: phase 03
- What: The account list is loaded again after each action and invitation; refused actions show as a notice above the list; invite errors got their own texts.
- Why: Always shows the server's state; the drafts had no error texts.
- Cost of change: low

## 2026-12-08 App identifier uses the domain webcodingcat.dev

- Type: change
- Phase: phase 03
- What: The app identifier is `dev.webcodingcat.tabbymail`, after the user's domain webcodingcat.dev.
- Why: The user pointed out that the domain is webcodingcat.dev, not webcodingcat.net.
- Cost of change: low

## 2026-12-08 Key derivation in the web worker through client callbacks

- Type: decision
- Phase: phase 03
- What: `ServiceClient.signIn` and `acceptInvitation` take an optional derivation callback, which the web interface runs in its worker.
- Why: One HTTP path, no caller breaks, and the page does not freeze.
- Cost of change: low

## 2026-12-08 Checkbox input covers its label

- Type: decision
- Phase: phase 03
- What: The checkbox block's hidden input lies invisibly over the whole label.
- Why: Clicks and Playwright's `check()` reach the input.
- Cost of change: low

## 2026-12-08 Server command output and exit codes

- Type: decision
- Phase: phase 03
- What: `delete` without `--yes` says what would be lost and exits 1; `accounts` prints USER, STATE, RIGHT and CONTACT ADDRESS; an unknown option or language exits 1 with a message.
- Why: Scripts can tell when nothing happened.
- Cost of change: low

## 2026-12-08 Start output names missing mail

- Type: decision
- Phase: phase 03
- What: `serve` prints that mail is off before the listening line when no mail server is configured.
- Why: The operator sees why no invitation mails go out.
- Cost of change: low

## 2026-12-08 Administration actions on accounts in other states

- Type: decision
- Phase: phase 03
- What: Deactivate changes only an active account and reactivate only a deactivated one; otherwise they change nothing and answer 204; an unknown account gives 404 `not_found`.
- Why: Simplest behaviour; no requirement names those cases.
- Cost of change: low

## 2026-12-08 Account list order and action answers

- Type: decision
- Phase: phase 03
- What: The account list is sorted by user name; actions and delete answer 204, the invitation route answers 200 `{ link, mailSent }` with a non-administrator invitation.
- Why: Stable order; administrator invitations come from the server command.
- Cost of change: low

## 2026-12-08 User names are stored in lower case

- Type: decision
- Phase: phase 03
- What: A user name is lower-cased before it is checked and stored, so "Alice" becomes "alice".
- Why: Names compare without regard to case.
- Cost of change: medium

## 2026-12-08 Latest invitation decides

- Type: decision
- Phase: phase 03
- What: Re-inviting a still invited name also takes over the new contact address, language and administrator right.
- Why: The administrator's latest input wins.
- Cost of change: low

## 2026-12-08 Contact address check

- Type: decision
- Phase: phase 03
- What: A contact address passes with the form name@domain, no spaces, at most 254 characters.
- Why: Only the form is required.
- Cost of change: low

## 2026-12-08 Mail errors carry only a code

- Type: decision
- Phase: phase 03
- What: A failed send is rethrown as `MailError` with only the transport's error code.
- Why: No server reply or credentials reach logs or answers.
- Cost of change: low

## 2026-12-08 Invitation mail wording

- Type: decision
- Phase: phase 03
- What: German and English invitation mails are impersonal like the drafts and name the user, the link and that it works once and for 7 days.
- Why: Matches the tone of the approved drafts.
- Cost of change: low

## 2026-12-08 Argon2id cost for the stored authKey

- Type: decision
- Phase: phase 03
- What: The service stores authKey as an Argon2id PHC string (m=19456 KiB, t=2, p=1) and compares in constant time; the recovery proof is stored as SHA-256.
- Why: authKey is already 32 random bytes, so a lower cost suffices.
- Cost of change: medium

## 2026-12-08 Session cookie without expiry

- Type: decision
- Phase: phase 03
- What: The session cookie lasts the browser session; the 30-minute idle limit is enforced on the server.
- Why: A cookie expiry would cut active sessions off.
- Cost of change: low

## 2026-12-08 Web interface language stays local at sign-in

- Type: decision
- Phase: phase 03
- What: The web interface keeps its locally picked language at sign-in; switching it while signed in also stores it on the account for mail.
- Why: Nothing asks the account language to drive the interface.
- Cost of change: low

## 2026-12-08 Session-ended notice only after a lost session

- Type: decision
- Phase: phase 03
- What: A first visit without a session goes to the sign-in page without a notice; the notice appears when a call answers `not_signed_in`.
- Why: A first visit has no session that could have ended.
- Cost of change: low

## 2026-12-08 Service shared types in one module

- Type: decision
- Phase: phase 03
- What: `Clock`, `systemClock`, `Mailer`, `MailMessage` and `AccountError(status, code, message)` live in packages/service/src/types.ts.
- Why: Mail, invitations and administration share them without cycles.
- Cost of change: low

## 2026-12-08 secret.key holds Base64 text

- Type: decision
- Phase: phase 03
- What: The file `secret.key` holds the server secret key as Base64 text, the format of `TABBYMAIL_SECRET_KEY`.
- Why: An operator can copy it into the variable.
- Cost of change: high

## 2026-12-08 SMTP port defaults by security

- Type: decision
- Phase: phase 03
- What: The SMTP port defaults to 587 for starttls, 465 for tls and 25 for none; a user without a password sends an empty password.
- Why: Usual ports for each mode.
- Cost of change: low

## 2026-12-08 Request limits and generic error codes

- Type: decision
- Phase: phase 03
- What: The body limit is 64 KiB; framework client errors map to `validation_error` (400), `body_too_large` (413), `unsupported_media_type` (415) or `bad_request`; 5xx answer `internal_error` with a generic message.
- Why: No internal detail leaks in error answers.
- Cost of change: low

## 2026-12-08 Database column conventions

- Type: decision
- Phase: phase 03
- What: Columns are snake_case, binary values BLOBs, times milliseconds; invitations have `used_at`, sessions `csrf_token`, `last_activity` and `with_recovery_code`.
- Why: One convention for all later migrations.
- Cost of change: high

## 2026-12-08 ServiceClient addresses and client-side error codes

- Type: decision
- Phase: phase 03
- What: ServiceClient calls `<baseUrl>/api/v1<path>`; a failed connection becomes `ServiceError(0, "network_error")` and an answer outside the error format `ServiceError(status, "unexpected_response")`.
- Why: Callers handle every failure through one error type.
- Cost of change: low

## 2026-12-08 Random bytes in core from one source

- Type: decision
- Phase: phase 03
- What: core takes all random bytes, the KDF salt included, from `randomBytes` of @noble/hashes.
- Why: One place to trust for randomness; the salt format is unchanged.
- Cost of change: low

## 2026-12-08 Testkit keeps the service environment internally

- Type: decision
- Phase: phase 03
- What: `runCommand` finds the service's environment through an internal WeakMap in testkit, so `RunningService` keeps its documented shape.
- Why: Interfaces stay as planned.
- Cost of change: low

## 2026-12-08 API error codes of phase 03

- Type: decision
- Phase: phase 03
- What: The API answers with fixed error codes such as 404 `invalid_invitation`, 409 `last_administrator`, 403 `account_deactivated` (right key only), 429 `too_many_attempts`, 403 `csrf_failed`; listed in ARCHITECTURE.md "Service: HTTP API".
- Why: Clients match on the codes, so they must be stable.
- Cost of change: medium

## 2026-12-08 Session cookie name, CSRF header and response extensions

- Type: decision
- Phase: phase 03
- What: The session cookie is `tabbymail_session`, the CSRF token comes from login and `GET /me` and goes in `X-CSRF-Token`; `POST /admin/invitations` returns `{ link, mailSent }`, `GET /invitations/:token` adds `expiresAt`, and `PUT /me/language` is new.
- Why: The draft shows the validity date and the mail notice; extensions do not break the documented shapes.
- Cost of change: medium

## 2026-12-08 Service program runs in-process for tests

- Type: decision
- Phase: phase 03
- What: `runProgram(args, io)` in a service module carries the whole command-line program and cli.ts only calls it.
- Why: Commands can be tested without starting a process.
- Cost of change: low

## 2026-12-08 Invitation and administration logic shared by routes and commands

- Type: decision
- Phase: phase 03
- What: Invitation and administration logic live in two service modules used by routes and commands; the last-administrator check is a `protectLastAdmin` option set only by web routes.
- Why: Server commands are not bound by the last-administrator web check.
- Cost of change: low

## 2026-12-08 Testkit service gets its own base URL

- Type: decision
- Phase: phase 03
- What: testkit `startService` reserves a free port and sets `TABBYMAIL_BASE_URL` to it.
- Why: Printed invitation links then open the running service in end-to-end tests.
- Cost of change: low

## 2026-12-08 Two Playwright projects

- Type: decision
- Phase: phase 03
- What: Playwright runs an `app` project (Electron) and a `web` project (Chromium, e2e/web.spec.ts).
- Why: The web interface is tested in a real browser beside the app.
- Cost of change: low

## 2026-12-08 Service tests use smtp-server directly

- Type: decision
- Phase: phase 03
- What: Service tests capture mail with `smtp-server` as a devDependency of service; no testkit capturing SMTP server is built yet.
- Why: testkit depends on service, so service tests cannot use it.
- Cost of change: low

## 2026-12-08 Web pages reuse the approved draft texts

- Type: decision
- Phase: phase 03
- What: The web pages use the approved draft texts verbatim; the recovery code block has an accessible region name.
- Why: The end-to-end test reads the code by that name.
- Cost of change: low

## 2026-12-08 Administration guide is its own document

- Type: decision
- Phase: phase 03
- What: Administration is described in docs/user/administration.md; only `set-up-account` joins `BUILT_WORKFLOWS`.
- Why: The workflow list in SPEC "Documentation" has no administration entry.
- Cost of change: low

## 2026-12-08 Client address behind a reverse proxy (Q1)

- Type: change
- Phase: phase 03
- What: An optional setting `TABBYMAIL_TRUSTED_PROXIES` names the reverse proxy's addresses or ranges; only from them is `X-Forwarded-For` trusted, otherwise the direct address counts.
- Why: The user chose it (Q1) so the per-address sign-in limit (AUTH-06) works behind a proxy and is safe by default.
- Cost of change: low

## 2026-12-08 Server command creates administrator invitations

- Type: assumption
- Phase: phase 03
- What: The command `create-admin <user name> <contact address>` creates an invitation with the administrator right, prints the link and mails it if mail is configured, also when administrators exist.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Administrator tasks as server commands

- Type: assumption
- Phase: phase 03
- What: Commands `invite`, `accounts`, `deactivate`, `reactivate`, `delete` (acts only with `--yes`), `grant-admin`, `revoke-admin` name accounts by user name.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: medium

## 2026-12-08 Invitation creates an invited account

- Type: assumption
- Phase: phase 03
- What: An invitation creates the account in state Invited; re-inviting an invited name issues a new link and voids the old one; a set-up name is refused.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: medium

## 2026-12-08 Deleting an invited account withdraws the invitation

- Type: assumption
- Phase: phase 03
- What: Deleting an invited account voids its link at once.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 User name and contact address format

- Type: assumption
- Phase: phase 03
- What: User names are 1 to 64 characters of a-z, 0-9, dot, dash and underscore, compared case-insensitively; contact addresses only need the form name@domain.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: medium

## 2026-12-08 Password rule: at least 10 characters

- Type: assumption
- Phase: phase 03
- What: A new password needs at least 10 characters, no other rules, entered twice on the setup page.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Language of invitation mails

- Type: assumption
- Phase: phase 03
- What: The invitation mail uses the language of the administrator's interface (command: `--language de|en`, default English); the account takes the setup page's language and later switches change its mail language.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Invitation without working mail

- Type: assumption
- Phase: phase 03
- What: Without configured or reachable mail the invitation is still created, the link shown to copy with a notice; the service starts without mail settings and says so.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Sign-in limits

- Type: assumption
- Phase: phase 03
- What: 5 wrong sign-ins per user name in 15 minutes lock that name for 15 minutes; 20 attempts per network address per 15 minutes; unknown names are counted the same way.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Ended session shows sign-in with notice

- Type: assumption
- Phase: phase 03
- What: A page whose session ended (sign-out, 30 minutes idle, account deactivated or deleted) shows the sign-in page with a short notice.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Deactivating or deleting ends sessions

- Type: assumption
- Phase: phase 03
- What: Deactivating or deleting an account ends its web sessions at once.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Administrators may act on their own account

- Type: assumption
- Phase: phase 03
- What: An administrator may deactivate, demote or delete their own account while another active administrator remains; only active administrators count.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 My account page in phase 03

- Type: assumption
- Phase: phase 03
- What: After sign-in the user lands on My account with user name, contact address, language switch and Sign out; Administration shows only for administrators.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Forgot password link waits for phase 05

- Type: assumption
- Phase: phase 03
- What: The sign-in page shows no Forgot password link until phase 05 builds it.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 Recovery code alphabet

- Type: assumption
- Phase: phase 03
- What: The recovery code uses A-Z and 2-7; typing ignores case, spaces and dashes.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: high

## 2026-12-08 Deleted accounts are overwritten in the database file

- Type: assumption
- Phase: phase 03
- What: Account deletion overwrites the deleted data in the database file so it cannot be recovered from it.
- Why: Planner's assumption for phase 03, accepted without a reply (Accept assumptions: yes).
- Cost of change: low

## 2026-12-08 App window status names the Tabbymail server

- Type: decision
- Phase: phase 02
- What: The app window's check result reads "Tabbymail server: ok, database: ok" instead of "Service: ...", and APP_01 expects that text.
- Why: UI-SPEC names the server "Tabbymail server" everywhere in the interface.
- Cost of change: low

## 2026-12-08 Sign-in window takes the height of its content

- Type: decision
- Phase: phase 02
- What: The app sign-in window keeps its 380 px width and grows in height with what it shows (error, second step) instead of a fixed 560 px.
- Why: UI-SPEC says the sign-in window grows with its content.
- Cost of change: low

## 2026-12-08 Second step of the sign-in drafts

- Type: decision
- Phase: phase 02
- What: The app sign-in draft gets the states second-factor and second-factor-error, where "No access to the authenticator app?" only points to the web interface; the web drafts get new-recovery-code and connect-second-factor, and Forgot password drops its two recovery states.
- Why: Follows the two-step sign-in and the single recovery code; the app has no recovery code field.
- Cost of change: low

## 2026-12-08 Operations guide keeps "the service" for tabbymail serve

- Type: decision
- Phase: phase 02
- What: docs/operations keeps calling the program `tabbymail serve` "the service"; README and developer docs call the field and server "Tabbymail server".
- Why: The renaming concerns the interface and user documentation, not the operator's view of the program.
- Cost of change: low

## 2026-12-08 Text contract for tests

- Type: decision
- Phase: phase 02
- What: `blocks:languageSelect.label` is "Language"/"Sprache", `app:window.serviceAddress` is "Tabbymail server"/"Tabbymail Server" and `app:window.check` "Check"/"Prüfen", `web:page.deriveKeys` is "Derive keys"/"Schlüssel ableiten".
- Why: Tests find these texts without reading code; the field follows the user's naming of the server.
- Cost of change: low
- Replaces: 2026-12-08 Text contract for tests

## 2026-12-08 One recovery code for data and second factor

- Type: change
- Phase: phase 02
- What: Each account has one recovery code, which keeps the data at a reset and replaces a lost second factor; there are no separate recovery codes of the second factor.
- Why: Two codes with one name confused the user at the manual check of phase 02, and one sheet of paper is simpler for the target group.
- Cost of change: high
- Replaces: 2026-12-08 Second factor recovery codes are called backup codes

## 2026-12-08 Reset with the recovery code replaces the second factor

- Type: change
- Phase: phase 02
- What: With the second factor on, a reset with the recovery code needs no code of the second factor and leaves the account to connect a new one; the empty restart without the recovery code still requires the code of the second factor.
- Why: Decided by the user; the recovery code stands for "everything lost but this sheet", and the empty restart must not let someone with access to the mailbox pause the devices.
- Cost of change: high

## 2026-12-08 Sign-in with the recovery code only in the web interface

- Type: change
- Phase: phase 02
- What: Only the web interface accepts the recovery code instead of the second factor's code; the session first stores a new recovery code and connects a new second factor, the old code stays valid until the new one is stored, and no device can sign in until the new second factor is connected.
- Why: Decided by the user; renewing the code and connecting a second factor are functions of My account.
- Cost of change: high

## 2026-12-08 Second factor: TOTP parameters

- Type: decision
- Phase: spec
- What: TOTP with SHA-1, 6 digits, 30-second step and a 160-bit secret; the service accepts one step before and after and each code once; a new second factor is connected only while none is on, after switching it off or after a sign-in or reset with the recovery code.
- Why: These are the only parameters every authenticator app reads; the replacement path is what AUTH-04 promises.
- Cost of change: high
- Replaces: 2026-12-08 Second factor: TOTP parameters and replacement

## 2026-12-08 The central service is called Tabbymail server in the interface

- Type: change
- Phase: phase 02
- What: The interface and the user documentation call the central service "Tabbymail server" ("Tabbymail Server"); the sign-in field has no description.
- Why: Asked for by the user at the manual check of phase 02.
- Cost of change: low

## 2026-12-08 Second factor asked in a second sign-in step

- Type: change
- Phase: phase 02
- What: App and web sign-in ask for user name and password first and for the second factor's code in a second step, only when it is on; `POST /devices` answers `401 second_factor_required` like `/auth/login`.
- Why: Asked for by the user at the manual check of phase 02.
- Cost of change: low

## 2026-12-08 Light/dark switch for the mail content

- Type: change
- Phase: phase 02
- What: The content of a mail follows the app's light or dark mode, adapted to dark in dark mode, and a dedicated light/dark switch in the reading pane, shown in both modes, overrides it for all mails; the choice is the synced setting `mailContentTheme` (`auto`, `light`, `dark`).
- Why: Decided by the user at the second manual check of phase 02: a light/dark switch is clearer than "Show original".
- Cost of change: low
- Replaces: 2026-12-08 Mail content follows the dark mode with a switch to the original

## 2026-12-08 App window opens at 1024 x 700

- Type: decision
- Phase: phase 02
- What: The app window opens at 1024 x 700 pixels and cannot be made smaller than 960 x 600.
- Why: The proposed minimum width of 960 is larger than the former default of 900.
- Cost of change: low

## 2026-12-08 Draft texts live beside the draft modules

- Type: decision
- Phase: phase 02
- What: Draft view texts sit in `drafts/views/<group>.texts.ts` (English and German, German typed against the English shape); product resources in `@tabbymail/ui/i18n` hold only blocks, the app window and the web page.
- Why: View drafts can be built in parallel; a later phase moves a view's texts into the product resources when it builds the view.
- Cost of change: low

## 2026-12-08 Drafts registry uses import.meta.glob

- Type: decision
- Phase: phase 02
- What: The drafts page collects its view modules with Vite's `import.meta.glob`.
- Why: No shared list for parallel plans to edit; drafts are never compiled into `dist`.
- Cost of change: low

## 2026-12-08 Layout CSS sits beside what it lays out

- Type: decision
- Phase: phase 02
- What: `@tabbymail/ui/styles.css` holds only tokens and block styles (one `@import` per block group); layout CSS lives beside the drafts, in `packages/desktop/renderer/window.css` and in `packages/web/src/page.css`.
- Why: One global stylesheet without CSS imports in `ui/src`, and parallel plans edit no shared file.
- Cost of change: low

## 2026-12-08 App keeps its interface and creates its translator

- Type: decision
- Phase: phase 02
- What: `<App engine={EngineConnection} />` keeps its signature and creates its translator from `navigator.language` and localStorage; the web page gets a small `createWebTranslator`.
- Why: The interface in ARCHITECTURE.md stays unchanged.
- Cost of change: low

## 2026-12-08 Language rule tested once in ui

- Type: decision
- Phase: phase 02
- What: The language rule is tested with all its cases in ui; the web gets one wired-in case; no DOM or React in these tests.
- Why: Shared behaviour is tested where it is implemented.
- Cost of change: low

## 2026-12-08 Building blocks built in three groups one after another

- Type: decision
- Phase: phase 02
- What: The building blocks are built in three plans (controls, overlays and feedback, collections) that run in sequence.
- Why: They share the blocks index, the stylesheet and the block resources.
- Cost of change: low

## 2026-12-08 Drafts give one proposal per open design point

- Type: decision
- Phase: phase 02
- What: The screen drafts show one proposal for each open point of UI-SPEC.md; the user approves or names changes at the manual check and a feedback round applies them.
- Why: Answer of the user at the start of phase 02; keeps the phase small, changes sit in one set of CSS variables.
- Cost of change: low

## 2026-12-08 Screen drafts open as a browser page with a switch bar

- Type: assumption
- Phase: phase 02
- What: `pnpm drafts` opens the drafts in the browser with a bar (not part of the product) for view, language, light/dark and window size; one extra page shows every building block in all states.
- Why: Simplest way to look at every view in both languages and themes without building the views' functions.
- Cost of change: low

## 2026-12-08 Drafts show every view with sample data and its states

- Type: assumption
- Phase: phase 02
- What: Every view of UI-SPEC.md has a draft with invented sample data and, where it has them, empty, busy and error states; drafts send and save nothing but the blocks behave as in the product.
- Why: The success criterion asks for every view; behaving blocks let the user judge the feel.
- Cost of change: low

## 2026-12-08 Proposed design values for phase 02

- Type: assumption
- Phase: phase 02
- What: Warm greys and signal colours of the approved first draft, body 14 px, small 12 px, headings 16/20 px, spacing base 4 px, app window at least 960 × 600, shortcuts of UI-SPEC.md plus Ctrl/Cmd+, for settings.
- Why: One concrete proposal per open point for the manual check.
- Cost of change: low

## 2026-12-08 Sign-in draft shows the narrow window alone

- Type: assumption
- Phase: phase 02
- What: The sign-in draft shows the narrow sign-in window on its own on a plain background standing for the desktop.
- Why: That is how the user meets it before the main window exists.
- Cost of change: low

## 2026-12-08 Web interface is a centred single column

- Type: assumption
- Phase: phase 02
- What: The web interface drafts are a centred single column that also fits a phone screen.
- Why: Mailed links such as the password reset are often opened on a phone.
- Cost of change: low

## 2026-12-08 Phase 01 window and page rebuilt from building blocks

- Type: assumption
- Phase: phase 02
- What: The real app window and web page of phase 01 keep their function, are rebuilt from the building blocks, follow the system's light/dark mode and get a language choice; full Settings and My account come with their phases.
- Why: Success criteria 3 and 4 need both interfaces on the blocks and switching languages now.
- Cost of change: low

## 2026-12-08 First interface language follows the system

- Type: assumption
- Phase: phase 02
- What: The first language is German if the system language (app) or first browser language (web) is German, otherwise English.
- Why: Matches what the user expects without asking.
- Cost of change: low

## 2026-12-08 Picked language is remembered locally for now

- Type: assumption
- Phase: phase 02
- What: The language choice offers "Deutsch" and "English" in their own language; a picked one is remembered on this computer or browser and no longer follows the system, and later moves to the account (web) and the synced settings (app).
- Why: Accounts and sync do not exist before phases 03 and 04.
- Cost of change: low

## 2026-12-08 Recovery code print shows only the code

- Type: assumption
- Phase: phase 02
- What: Printing a recovery code prints only the code in groups of four under a short heading.
- Why: Nothing else belongs on a sheet kept in a drawer.
- Cost of change: low

## 2026-12-08 Screen drafts stay in the repository, outside the product

- Type: assumption
- Phase: phase 02
- What: The drafts are neither in the installer nor in the service and stay in the repository as the reference for later phases.
- Why: Later phases build their views to match them.
- Cost of change: low

## 2026-12-08 Key derivation parameters use the API's field names

- Type: decision
- Phase: phase 01
- What: `KdfParams` in core names the Argon2id repetition count `passes`, as the API shape in ARCHITECTURE.md does.
- Why: The phase plan had `iterations`; aligning before phase 03 stores accounts costs nothing.
- Cost of change: low

## 2026-12-08 Phase 01 closed before its CI run on all systems

- Type: decision
- Phase: phase 01
- What: Phase 01 closes with the end-to-end test green on Windows and in a local Linux container; success criterion 4 is confirmed by the first CI run after the push, which phase 02 reads.
- Why: The workflow runs only on the milestone branch, and the phase does not wait for CI.
- Cost of change: low

## 2026-12-08 End-to-end limits kept until the first macOS run

- Type: decision
- Phase: phase 01
- What: The end-to-end limits stay at 120 s per test and 20 min per run, and Playwright also writes an HTML report that CI uploads on failure.
- Why: The full local run takes about 17 s, but the first macOS run is still unknown.
- Cost of change: low

## 2026-12-08 Fuses set by electron-builder

- Type: decision
- Phase: phase 01
- What: The hardened fuses are set with electron-builder's `electronFuses` option, and its build resources folder is `resources`.
- Why: It sets fuses before signing on macOS and keeps the bundle folder `build/` in the package.
- Cost of change: low

## 2026-12-08 Uninstall waits for the uninstaller

- Type: decision
- Phase: phase 01
- What: testkit's Windows uninstall waits up to 60 s until the uninstaller file is gone before removing the folder; `canLogin` returns false only on an authentication failure.
- Why: The NSIS uninstaller hands over to a copy of itself and exits early.
- Cost of change: low

## 2026-12-08 Desktop bundles everything into build

- Type: decision
- Phase: phase 01
- What: All desktop packages are devDependencies and the bundle goes to `packages/desktop/build/` (main.js, utility.js, preload.cjs, renderer/); native modules move to dependencies when the engine first uses one.
- Why: The packaged asar holds only the bundle (E12).
- Cost of change: low

## 2026-12-08 Data folder handed to the engine on the port

- Type: decision
- Phase: phase 01
- What: The main process sends `{ dataDir }` as the first port message, and the engine is created once.
- Why: The engine needs no environment or arguments of its own.
- Cost of change: low

## 2026-12-08 Server program without a command

- Type: decision
- Phase: phase 01
- What: Running `tabbymail` without a command or with an unknown one prints the help to stderr and exits 1; `--help` is listed in `COMMANDS`.
- Why: It is the simplest behaviour and the docs check covers `--help`.
- Cost of change: low

## 2026-12-08 Server program announces its address

- Type: decision
- Phase: phase 01
- What: `serve` prints `listening on http://<host>:<port>` with the bound port and closes server and database on SIGINT and SIGTERM; a configuration error exits 1 with only its message.
- Why: Tests and operators read the real port when it is chosen by the system.
- Cost of change: low

## 2026-12-08 Engine version as a constant

- Type: decision
- Phase: phase 01
- What: `ENGINE_VERSION` is a constant in the engine source, and its unit test fails if it differs from the package version.
- Why: The engine stays bundleable without reading package.json outside its source folder.
- Cost of change: low

## 2026-12-08 Placeholder app view without component library

- Type: decision
- Phase: phase 01
- What: The phase 01 app view uses plain React elements; react is a dependency of ui, and desktop adds react-dom itself.
- Why: UI-SPEC makes phase 01 windows unstyled placeholders; phase 02 builds the building blocks.
- Cost of change: low

## 2026-12-08 Web package ships only its built page

- Type: decision
- Phase: phase 01
- What: `@tabbymail/web` has no exports; its built page lies in `packages/web/dist/`, and tsc writes only declarations to `out/` for type checking.
- Why: The service serves the built files; `vite build` empties `dist/` without touching tsc's build info.
- Cost of change: low

## 2026-12-08 JSON 404 of the service

- Type: decision
- Phase: phase 01
- What: An unknown path outside the web interface answers 404 with `{ error: { code: "not_found", message } }`.
- Why: It follows the service's error format.
- Cost of change: low

## 2026-12-08 Validation of the service settings

- Type: decision
- Phase: phase 01
- What: `readConfig` rejects a base URL that is not http/https or has a query or fragment, and reads `TABBYMAIL_LISTEN` as `<host>:<port>` with IPv6 in brackets.
- Why: Wrong settings fail at start instead of in operation.
- Cost of change: low

## 2026-12-08 HKDF input of the key split

- Type: decision
- Phase: phase 01
- What: `splitMaster` uses the master as HKDF input key, no salt, and the label as info.
- Why: ARCHITECTURE.md named only distinct labels; this is the standard use of HKDF on a uniformly random input.
- Cost of change: medium (free until phase 03 stores the first accounts, then a migration of all keys)

## 2026-12-08 Engine method group system

- Type: decision
- Phase: phase 01
- What: The engine protocol gets `system.check`, and `EngineConnection` is typed in engine-api for ui and desktop.
- Why: The app window needs the engine version and the service's health answer; it extends the protocol without changing it.
- Cost of change: low

## 2026-12-08 Binary content over the engine port by copy

- Type: decision
- Phase: phase 01
- What: Binary content goes over the engine port as `Uint8Array` by structured clone, never in a transfer list.
- Why: A transferred buffer arrives as `null` on Electron's port (E11).
- Cost of change: low

## 2026-12-08 Fixed text contracts for window and documents

- Type: decision
- Phase: phase 01
- What: The app window has a "Tabbymail server" field, a "Check" button and a status element; documents name variables as `TABBYMAIL_*` in backticks and views as `**<name>** view`.
- Why: Tests and documentation checks find them without reading code.
- Cost of change: low

## 2026-12-08 Service serves the built web package

- Type: decision
- Phase: phase 01
- What: The server program serves the web interface from the built `@tabbymail/web` package, listed as its dependency.
- Why: One program delivers API and interface.
- Cost of change: low

## 2026-12-08 Engine system check times out after 5 seconds

- Type: decision
- Phase: phase 01
- What: `system.check` gives up after 5 seconds and reports the service as an error.
- Why: The window must not hang on an unreachable address.
- Cost of change: low

## 2026-12-08 Key derivation page checked by review

- Type: decision
- Phase: phase 01
- What: Success criterion 2 of phase 01 gets no test row; the review of the web plan checks it by opening the built page.
- Why: No requirement of this phase promises it.
- Cost of change: low

## 2026-12-08 Documentation checks read service exports

- Type: decision
- Phase: phase 01
- What: The DOC tests in testkit read `COMMANDS` and `CONFIG_VARIABLES` from the service package.
- Why: Tests must not parse source files.
- Cost of change: low

## 2026-12-08 Health answer of the service

- Type: assumption
- Phase: phase 01
- What: The health request answers 200 with status and database `ok` when a test query works and 503 with `error`/`unreachable` otherwise.
- Why: Monitoring tools can rely on the status code alone.
- Cost of change: medium

## 2026-12-08 Service settings of phase 01

- Type: assumption
- Phase: phase 01
- What: The service reads only data folder, base URL and listen address until a later phase needs more.
- Why: Mail and secret settings have no user before phase 03.
- Cost of change: low

## 2026-12-08 Server commands of phase 01

- Type: assumption
- Phase: phase 01
- What: The server program offers `tabbymail serve` and `tabbymail --help`; more commands follow in phase 03.
- Why: Nothing else is needed to run the walking skeleton.
- Cost of change: low

## 2026-12-08 Database created at first start

- Type: assumption
- Phase: phase 01
- What: The service creates `tabbymail.db` in its data folder at first start, prepared for migrations and without tables yet.
- Why: Later phases add tables as numbered migrations.
- Cost of change: low

## 2026-12-08 Service only at the root of its address

- Type: assumption
- Phase: phase 01
- What: A base URL with a path is not supported; the operation guide says so.
- Why: It keeps web delivery and the fallback rule simple.
- Cost of change: medium

## 2026-12-08 Placeholder page and window of phase 01

- Type: assumption
- Phase: phase 01
- What: The web page derives keys from a password and shows time and fingerprint; the app window checks a service address and shows the engine version and health answer.
- Why: They prove the success criteria without building a look before phase 02.
- Cost of change: low

## 2026-12-08 Unsigned installers per system

- Type: assumption
- Phase: phase 01
- What: Installers are unsigned: per-user NSIS on Windows, dmg on macOS, AppImage on Linux, named `Tabbymail-<version>-<arch>.<ext>`, without a desktop shortcut and without .deb.
- Why: They need no administrator rights or certificates, so tests install them like a user.
- Cost of change: medium

## 2026-12-08 End-to-end test installs into a temporary folder

- Type: assumption
- Phase: phase 01
- What: The end-to-end test installs the app from the installer of the same run into a temporary folder and removes it afterwards; the test mail server is only checked for login yet.
- Why: A copy the developer installed stays untouched.
- Cost of change: low

## 2026-12-08 Chromium sandbox on the Linux CI runner

- Type: assumption
- Phase: phase 01
- What: A workflow step lifts Ubuntu's user-namespace restriction on the Linux runner; the app keeps its sandbox.
- Why: The tests check the real sandboxed app without changing the product.
- Cost of change: low

## 2026-12-08 Documentation scope of phase 01

- Type: assumption
- Phase: phase 01
- What: Phase 01 writes README, CONTRIBUTING, a developer guide and the five operation pages, but no user guide page yet.
- Why: No user workflow exists yet.
- Cost of change: low

## 2026-12-08 TypeScript 6 beside TypeScript 7 for the linter

- Type: decision
- Phase: prepare
- What: TypeScript 7 (`typescript7`, alias of `typescript@7`) type checks and builds; the package `typescript` is `@typescript/typescript6`, which typescript-eslint uses.
- Why: typescript-eslint 8.75 accepts only TypeScript below 6.1 as peer, and TypeScript 7.0 has no stable JavaScript API; the TypeScript team publishes `@typescript/typescript6` for exactly this.
- Cost of change: low

## 2026-12-08 Repository created public

- Type: decision
- Phase: prepare
- What: The GitHub repository webcodingcat/tabbymail was created public right away instead of private first.
- Why: The user asked for it when /wcc:prepare offered to create the repository.
- Cost of change: low

## 2026-12-08 Spec approved

- Type: approval
- Phase: spec
- What: The user approved REQUIREMENTS.md, SPEC.md, ARCHITECTURE.md, ROADMAP.md and UI-SPEC.md, including every entry of phase spec with a high cost of change and the test levels.
- Why: Approval at the end of the spec, after the summary and the first screen draft.
- Cost of change: low

## 2026-12-08 Stack: TypeScript with Electron as web shell

- Type: decision
- Phase: spec
- What: One language, TypeScript on Node 24: service with Fastify, SQLite (better-sqlite3) and Kysely; interfaces with React, react-aria-components and i18next; desktop app on Electron 45; mail with ImapFlow, Nodemailer, postal-mime, OpenPGP.js and PKI.js; shared core with hash-wasm and the noble libraries; tests with Vitest and Playwright (versions in SPEC.md).
- Why: Chosen by the user after a comparison. The user knows JavaScript; the key core must run in a browser anyway; Electron is the only shell with documented UI tests on Windows, Linux and macOS and one browser engine. A measurement on Windows (E1) showed Tauri with a Node sidecar uses the same memory as Electron (about 200 MB), has twice the processes and starts slower; only its download is smaller.
- Rejected: Tauri with a Node sidecar (no memory gain on Windows, three browser engines, young third-party test plugin on macOS); Wails 3 and native Go toolkits (Go as second language, no real-window tests, no HTML display); Electrobun (immature, no Windows 10); React Native and .NET MAUI (no Linux); Kotlin Compose and Qt (bundle Chromium on desktop or Linux); Flutter (no S/MIME encryption library, community webviews on Linux); Avalonia (no real-window tests on Linux, core written twice, C#); native Rust as MailCraft and Flectar Mail show it (own HTML renderer, editor and S/MIME, Rust); one native code base per system (three interfaces); building on MailCraft (changes the idea, large foreign Rust code base).
- Sources: nodejs.org/dist/index.json; releases.electronjs.org; playwright.dev/docs/api/class-electron; electronjs.org/docs/latest/tutorial/automated-testing; v2.tauri.app/develop/tests/webdriver; github.com/wailsapp/wails releases and docs; registries of npm, crates.io, pub.dev, NuGet read on 2026-12-08; docs.avaloniaui.net/docs/testing; docs.flutter.dev/reference/supported-platforms.
- Cost of change: high

## 2026-12-08 S/MIME in the first version: RSA, AES-256-CBC, no AES-GCM

- Type: assumption
- Phase: spec
- What: S/MIME supports RSA certificates; the app encrypts with AES-256-CBC and RSA PKCS #1 v1.5 key transport, reads that and RSA-OAEP, and shows mail encrypted with AES-GCM as not decryptable. node-forge handles legacy PKCS #12 files and the PKCS #1 v1.5 key transport beside PKI.js.
- Why: E5 showed PKI.js cannot do PKCS #1 v1.5 key transport or AES-GCM; PKCS #1 v1.5 with AES-CBC is what OpenSSL writes by default and what mail programs read most widely. Certificates with elliptic curves were not tested.
- Cost of change: medium

## 2026-12-08 Interface and mail engine are separated by a protocol

- Type: decision
- Phase: spec
- What: The interface talks to the mail engine only through the engine protocol (requests, responses, events as JSON); the engine reaches the platform only through `platform` (store, keystore, mail transport, notifications).
- Why: Asked for by the user so that mobile apps can be added later; the webmailer needs the same split. It also keeps mail work out of the window process.
- Cost of change: high

## 2026-12-08 Key hierarchy: password, account key, recovery code

- Type: decision
- Phase: spec
- What: Argon2id (64 MiB, 3 passes) gives a master; HKDF splits it into an authentication key the service sees, a key that wraps the account key, and the seed of an offline unlock key pair. A random account key encrypts all sync entries and is stored wrapped under the password key and under the recovery code (160 bits, Base32). Every account also gets a key pair for later sharing. Details in ARCHITECTURE.md, "Keys".
- Why: Follows decisions/password-recovery.md (password change and reset re-wrap, no re-encryption) and keeps proving identity apart from decrypting; the sharing pair avoids converting accounts later.
- Cost of change: high

## 2026-12-08 Sync entry format and collections

- Type: decision
- Phase: spec
- What: A sync entry is a versioned envelope (XChaCha20-Poly1305, bound to account, item, collection and key generation) around JSON with a schema number; the collections are mailbox, mail-password, signature, setting, own-key and peer-key.
- Why: The service must see only opaque bytes; the schema number and envelope version allow later changes without a break.
- Cost of change: high

## 2026-12-08 Local lock: device key at the service, offline unlock by key pair

- Type: decision
- Phase: spec
- What: The local database is encrypted with a local data key that is stored twice: wrapped under a device key only the service holds, and sealed to a public key derived from the password. The device credential lies in the keystore of the operating system and decrypts nothing.
- Why: A locked offline device cannot open without the password, by encryption; and a device can follow a password change without the password being typed on it, because it only needs the new public key.
- Cost of change: high

## 2026-12-08 Service API and data schema

- Type: decision
- Phase: spec
- What: JSON API under /api/v1 with the endpoints, error format and authentication in ARCHITECTURE.md; web sessions by cookie, devices by bearer credential; the desktop app signs in through the API with the password typed in the app; the tables in ARCHITECTURE.md with numbered migrations; program kinds in a `clients` table with `desktop` built in.
- Why: Interface and devices are built in parallel against it; the `clients` table lets a registered webmailer be added as a further kind.
- Cost of change: high

## 2026-12-08 Second-factor secret is encrypted with a server secret key

- Type: decision
- Phase: spec
- What: The TOTP secret is stored encrypted (AES-256-GCM) with a server secret key: `TABBYMAIL_SECRET_KEY` if set, otherwise a file `secret.key` the service creates in its data folder at the first start.
- Why: The service must read the secret to check codes. Creating the key itself keeps the installation to one step and a backup of the data folder complete; an operator who wants the key apart from the database sets the variable.
- Cost of change: high

## 2026-12-08 Public addresses and configuration names of the service

- Type: decision
- Phase: spec
- What: API under `/api/v1`, health request at `/healthz`, web interface at `/` with the mailed links `/invite/<token>`, `/reset/<token>` and `/confirm-address/<token>`, all below `TABBYMAIL_BASE_URL`; the service speaks plain HTTP behind a reverse proxy; the configuration variables are those listed in ARCHITECTURE.md.
- Why: Links in sent mails, the address typed into the app and an operator's configuration must keep working across versions.
- Cost of change: high

## 2026-12-08 Paused devices: open their data, resume with the new password, first upload wins

- Type: decision
- Phase: spec
- What: After a reset without the recovery code a paused device still gets its device key and opens its local data, but may only resume or sign out. After the new password was typed it takes the new account key; the first device to upload seeds the empty account, every later one discards its own sync entries and takes over that state.
- Why: Without the device key a paused device could not read the state it is meant to bring back (REC-07); the service-side mark makes "the first wins" (REC-11) independent of device clocks.
- Cost of change: high

## 2026-12-08 Content of the sync collections

- Type: decision
- Phase: spec
- What: The fields of mailbox, mail-password, signature, setting, own-key and peer-key are fixed in ARCHITECTURE.md: PGP keys ASCII-armoured without passphrase, S/MIME keys and certificates as Base64 DER, settings one entry per key with an item id derived from the key, unknown fields and setting keys kept untouched.
- Why: Every device of an account reads what another wrote, also across versions; private keys need no passphrase of their own inside an entry the account key already encrypts.
- Cost of change: high

## 2026-12-08 Sync conflicts: the later arrival at the service wins

- Type: decision
- Phase: spec
- What: Of two changes to the same entry, the one that reaches the service later wins; the service numbers accepted writes per account and devices follow that order.
- Why: The user confirmed "the later change wins"; arrival order needs no trusted clocks on devices.
- Cost of change: medium
- Replaces: 2026-12-08 Sync conflicts: later change wins

## 2026-12-08 Design is decided with screen drafts in phase 02

- Type: decision
- Phase: spec
- What: UI-SPEC.md fixes only building blocks, view names and behaviour rules; colours, typography, layout, light and dark mode and shortcuts stay open until the user approved the screen drafts of phase 02.
- Why: The user pointed out that no design decision was taken yet; IDEA.md asks for drafts before implementation.
- Cost of change: low

## 2026-12-08 Validity periods and recovery code confirmation

- Type: assumption
- Phase: spec
- What: Invitation 7 days, reset link 1 hour, address confirmation 24 hours, web session 30 minutes without activity; the user confirms the recovery code by ticking a box and typing its last group.
- Why: Open in IDEA.md; common values, short where a link opens an account.
- Cost of change: low

## 2026-12-08 The app keeps its local data open while it runs

- Type: assumption
- Phase: spec
- What: The app does not close its local data again while running; it closes when the app quits.
- Why: Open in IDEA.md; a mail program fetches in the background, and the sign-in to the operating system protects a running session.
- Cost of change: low

## 2026-12-08 Linux without a keyring service

- Type: assumption
- Phase: spec
- What: Where Linux offers no keyring service, the device credential is stored with the weak protection Electron falls back to, and the operation guide says so.
- Why: The credential decrypts nothing; a copied credential gives what IDEA.md already accepts for a lost device that is not locked yet.
- Cost of change: low

## 2026-12-08 Test levels: service and engine tests without a window are `unit`

- Type: decision
- Phase: spec
- What: Tests that start the service in-process or run the mail engine against the local test mail server count as `unit`; `e2e` is only what needs a real browser or the app windows.
- Why: They run in seconds; the walk-through on three systems stays small.
- Cost of change: low

## 2026-12-08 Licence identifier AGPL-3.0-only

- Type: assumption
- Phase: spec
- What: The licence is recorded as AGPL-3.0-only.
- Why: IDEA.md says AGPL-3.0 without "or later".
- Cost of change: medium

## 2026-12-08 Design basics chosen by the user before approval

- Type: approval
- Phase: spec
- What: Mail view in three columns; light and dark mode following the system; one density, comfortable, with no compact setting in the first version; blue accent; font of the operating system; a style of its own; no product name inside the app windows and no frame around their content; sign-in as a small window with only the form; locking a device is called "Remove" and the device leaves the list; the usual shortcuts of desktop mail programs, fixed; German texts avoid addressing the user and use "du" where they must.
- Why: Answers of the user to the design questions and to the first screen draft, before the approval of the spec.
- Cost of change: low
- Replaces: 2026-12-08 German interface uses the informal address

## 2026-12-08 Password recovery: recovery code plus device rescue

- Type: decision
- Phase: idea
- What: Reset link plus recovery code keeps all data; without the code the account starts empty and a paused device re-uploads only after the new password was typed on it (see decisions/password-recovery.md).
- Why: Decided by the user in a clarification session; the link alone must never release data.
- Cost of change: high

## 2026-12-08 Sign-in with user name, separate contact address

- Type: decision
- Phase: idea
- What: Users sign in with a fixed, freely chosen user name; the contact e-mail address is changeable after confirmation.
- Why: Chosen by the user so the sign-in does not depend on the mail provider.
- Cost of change: high

## 2026-12-08 Administrator is a normal account with a right

- Type: decision
- Phase: idea
- What: An administrator is a normal account with an additional right; the first is created by a server command.
- Why: Chosen by the user in the interview.
- Cost of change: medium

## 2026-12-08 First version is service plus desktop app

- Type: decision
- Phase: idea
- What: The first version covers the central service and the desktop app; calendar, webmailer, mobile apps and contacts follow.
- Why: Chosen by the user; matches the success criterion.
- Cost of change: medium

## 2026-12-08 Second factor is TOTP in the first version

- Type: assumption
- Phase: idea
- What: The second factor is a code from an authenticator app; hardware keys and passkeys are possible later.
- Why: Works everywhere without extra hardware; confirmed by the user.
- Cost of change: medium

## 2026-12-08 Mail password sync can be switched off per mailbox

- Type: assumption
- Phase: idea
- What: Syncing the mail password is on by default and can be switched off per mailbox.
- Why: The success criterion speaks of mailboxes whose password is synced; confirmed by the user.
- Cost of change: low

## 2026-12-08 Desktop app keeps mail locally

- Type: assumption
- Phase: idea
- What: Mail is kept locally behind the device lock so reading and search work offline.
- Why: Offline use without time limit needs it; confirmed by the user.
- Cost of change: medium

## 2026-12-08 Deactivated and deleted accounts

- Type: assumption
- Phase: idea
- What: Deactivated: no sign-in, devices get no key or data, server data stays, can be reactivated. Deleted: server data gone, devices keep local data until sign-out.
- Why: Follows from 'sign out always works'; confirmed by the user.
- Cost of change: medium

## 2026-12-08 Installation size: up to a few hundred accounts

- Type: assumption
- Phase: idea
- What: One installation serves a family, club or small company, up to a few hundred accounts.
- Why: Self-hosting, no large hosted offering; confirmed by the user.
- Cost of change: medium

## 2026-12-08 Last administrator is protected

- Type: assumption
- Phase: idea
- What: The last remaining administrator cannot be deleted, deactivated or demoted in the web interface.
- Why: Prevents locking the administration out; confirmed by the user.
- Cost of change: low

## 2026-12-08 Project name Tabbymail

- Type: assumption
- Phase: idea
- What: The project is called Tabbymail; the folder tabbymail stays.
- Why: The user's idea and the folder already carry the name.
- Cost of change: low

## 2026-12-08 Tampered web interface is an accepted limit

- Type: decision
- Phase: idea
- What: The protection covers stored data; an operator who tampers with the delivered web page could capture the password, which is accepted.
- Why: Chosen by the user; keeps password handling in the web interface.
- Cost of change: high

## 2026-12-08 Sharing between accounts is possible later

- Type: decision
- Phase: idea
- What: Nothing is shared in the first version, but accounts are prepared so sharing can be added without converting every account.
- Why: Chosen by the user; cheap now, expensive to retrofit.
- Cost of change: high

## 2026-12-08 Password mailboxes only, entry prepared for OAuth

- Type: decision
- Phase: idea
- What: The first version supports only password sign-in at mail providers; the synced mailbox entry allows several kinds of credentials.
- Why: Chosen by the user; the two-week test needs no OAuth mailbox.
- Cost of change: medium

## 2026-12-08 Recipient suggestions from local mail

- Type: decision
- Phase: idea
- What: The desktop app suggests recipient addresses from locally stored mail; nothing is synced.
- Why: Chosen by the user; needed for daily use, adds nothing to the service.
- Cost of change: low

## 2026-12-08 Webmailer is registered by the administrator

- Type: decision
- Phase: idea
- What: A webmailer connects only after an administrator registered it, belongs to one service, and the password is typed only on a page of the central service; sessions appear in the device list (see decisions/webmailer-relation.md).
- Why: Decided by the user in a clarification session; the administrator can judge a foreign server better than each user.
- Cost of change: high

## 2026-12-08 Success criterion: systems and manual checks

- Type: decision
- Phase: idea
- What: Automated tests run the walk-through on Windows, Linux and macOS with every build; the user runs it by hand once before the first version, and uses the app daily for two weeks on macOS and Windows (see decisions/success-criterion-systems.md).
- Why: Decided by the user in a clarification session; the user has all three systems.
- Cost of change: medium
