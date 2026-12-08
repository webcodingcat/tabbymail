# ROADMAP: Tabbymail

<!-- A milestone is a version: it ends with all end-to-end tests and a tag.
     A phase is a slice of it that runs and can be checked.
     /wcc:report (or /wcc:phase from FEEDBACK.md) inserts feedback
     phases (F1, ...) for reported bugs,
     /wcc:change backlog phases (B1, ...) for backlog items the user takes
     in, and further milestones before "Later".
     A finished phase shrinks to one line. -->

## Milestone 1: first version (central service and desktop app)

- [ ] 01 Walking skeleton: the service, the web interface, the app with
      its mail engine, and the test harness against the real environment
      (real browser, real app windows on Windows, Linux and macOS, local
      test mail server). Its page and its window are unstyled placeholders
      that phase 02 replaces; it builds no look.
      Requirements: APP-01, OPS-02.
      Success criteria:
      1. The service starts and answers the health request.
      2. A page of the web interface derives keys from a password in the
         browser with the shared core.
      3. The app starts from its installer on Windows, Linux and macOS,
         and its window shows an answer that came from the mail engine and
         from the service.
      4. One end-to-end test starts the service, the test mail server and
         two app instances with separate data, and passes in the CI on all
         three systems.
- [ ] 02 Screen drafts and building blocks. Requirements: ACC-10, APP-02,
      APP-04. Depends on: 01.
      Success criteria:
      1. The user sees a draft of every view listed under "Views" in
         UI-SPEC.md, with sample data, in German and English.
      2. The user has approved everything UI-SPEC.md marks as open:
         colours, light and dark mode, typography, spacing and density,
         minimum window size, the layout of each view, keyboard shortcuts
         and the form of address in German; UI-SPEC.md holds the results
         with nothing left open.
      3. The building blocks of UI-SPEC.md exist once and both interfaces
         use them.
      4. Both interfaces switch between German and English.
      Stops for: manual check.
- [ ] 03 Accounts and administration. Requirements: ACC-01, ACC-02,
      ACC-03, ACC-04, ACC-05, ACC-06, ACC-07, ACC-09, ACC-11, CLI-01,
      CLI-02, AUTH-01, AUTH-06, AUTH-07, AUTH-08, REC-01, NOTE-01,
      NOTE-03. Depends on: 02.
      Success criteria:
      1. A command on the server creates the first administrator.
      2. The administrator invites a user; the user sets a password
         through the mailed link and is shown a recovery code.
      3. The user signs in to the web interface; the administrator can
         deactivate, reactivate and delete the account.
      4. A look into the database shows no password and no key that can
         be read.
- [ ] 04 Sync and devices at the service. Requirements: SYNC-01, SYNC-02,
      SYNC-03, SYNC-04, SYNC-06, SYNC-07, SYNC-09, DEV-01, DEV-03, DEV-05,
      DEV-07, DEV-08. Depends on: 03.
      Success criteria:
      1. Two devices of one account see each other's changes within
         seconds.
      2. Two changes to the same entry end in the same state on both.
      3. A locked device, and a device of a deactivated account, get
         nothing more from the service.
      4. The stored entries are unreadable in the database.
- [ ] 05 Second factor, password change and recovery. Requirements:
      ACC-08, ACC-12, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-09, REC-02,
      REC-03, REC-04, REC-05, REC-06, REC-08, REC-09, REC-10, NOTE-02.
      Depends on: 04.
      Success criteria:
      1. A user switches on the second factor and needs it to sign in; a
         user who lost it gets back in with one of its recovery codes.
      2. A user changes the password and signs in with the new one; the
         synced entries are still readable.
      3. A user who forgot the password gets a reset link; with the
         recovery code the account keeps its entries and its devices keep
         working, without it the account starts empty and its devices are
         paused.
      4. Each of these events arrives as a notification mail.
- [ ] 06 App: sign-in, local lock and device list. Requirements: APP-03,
      APP-05, DEV-02, DEV-04, DEV-06, LOCK-01, LOCK-02, LOCK-03, LOCK-04,
      LOCK-05, LOCK-06, LOCK-07, LOCK-08, REC-07, REC-11, SYNC-08.
      Depends on: 05.
      Success criteria:
      1. The user signs in to the service in the app; at the next start
         with the service reachable it opens without asking.
      2. With the service stopped, the app opens after the Tabbymail
         password was entered.
      3. A device locked in the web interface deletes its local data when
         it reaches the service again, and does not open offline without
         the password before that.
      4. "Sign out from this computer" works in all three places, also
         with the service stopped.
      5. After a reset without the recovery code, a device uploads its
         state only after the new password was typed on it.
- [ ] 07 Mailboxes and reading. Requirements: MBOX-01, MBOX-02, MBOX-03,
      MBOX-04, MBOX-05, MBOX-06, MBOX-07, MBOX-08, MSG-01, MSG-02, MSG-03,
      MSG-04, SYNC-05. Depends on: 06.
      Success criteria:
      1. The user adds a mailbox on device A; device B shows it and its
         mail after signing in, without entering anything else.
      2. The user reads plain and HTML mail, opens attachments and finds
         mail by search, also offline.
      3. Reading, flagging, moving and deleting show up at the mail
         server, and changes made there show up in the app.
      4. An HTML mail loads nothing from the network until the user
         allows it.
- [ ] 08 Writing. Requirements: COMP-01, COMP-02, COMP-03, COMP-04,
      COMP-05, COMP-06. Depends on: 07.
      Success criteria:
      1. The user writes a formatted mail with an attachment and a
         signature, sends it, and finds it in Sent.
      2. Reply, reply to all and forward quote the original.
      3. A mail being written survives closing the app as a draft.
      4. Recipient addresses are suggested from the mail on the device.
- [ ] 09 PGP and S/MIME. Requirements: CRY-01, CRY-02, CRY-03, CRY-04,
      CRY-05, CRY-06, CRY-07, CRY-08, CRY-09. Depends on: 08.
      Success criteria:
      1. The user generates a PGP key and imports an S/MIME certificate on
         device A; device B can use both after signing in.
      2. The user sends and reads signed and encrypted mail with PGP and
         with S/MIME, and sees for each mail whether signature and
         decryption succeeded.
      3. While writing, the app says whether every recipient can receive
         the mail encrypted.
      4. Mail exchanged with GnuPG and OpenSSL is accepted in both
         directions.
- [ ] 10 Walk-through, container image, release and acceptance.
      Requirements: OPS-01, OPS-03, OPS-04, ACPT-01, ACPT-02, ACPT-03.
      Depends on: 09.
      Success criteria:
      1. The automated walk-through of the success criterion passes in
         the CI on Windows, Linux and macOS.
      2. The service runs from its container image, set up by following
         the operation guide.
      3. A release-candidate tag produces the three installers and the
         image.
      4. The user has run the walk-through by hand with each system as
         second device once, and the administrator, second-factor and
         recovery steps with real mail.
      5. The user has worked with the app on macOS and Windows as the
         only mail program for two weeks.
      Stops for: manual check.

## Later

- Calendar in the programs (CalDAV)
- Self-hosted webmailer, registered by the administrator
- Mobile apps for iOS and Android
- Contacts (CardDAV)
- More interface languages
- Signed installers
- Stronger protection of a device's data: TPM, no start without the
  service, hardware key
