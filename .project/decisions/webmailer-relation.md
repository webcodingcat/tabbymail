# Decision: how the webmailer relates to the central service

Status: decided by the user on 2026-12-08, during the idea interview.

## Question

The later webmailer is a mail program with a server of its own; during a
session that server holds the user's keys and mail passwords in memory. Who
determines which webmailers may connect to a central service? The answer
shapes how programs sign in to the service already in the first version: what
a "device" is, whether a program is known to the service, and what appears in
the device list and can be locked.

## Decision

The administrator registers a webmailer ("variant 1" in the discussion). The
user chose variant 1 as recommended; the recommendation included the three
additions below (where the password is typed, one service per webmailer, what
locking means).

### Registration

- A webmailer may connect to a central service only after an administrator
  of that service registered it. The service hands out data to registered
  webmailers only.
- The administrator can remove a webmailer again: all its sessions end and no
  new ones start.
- A central service may register several webmailers.
- A webmailer belongs to exactly one central service.
- Webmailer and central service may run on the same machine; the operation
  guide can describe that setup, with the registration as one of its steps.
- A user who never signs in at a webmailer is not affected by it: without a
  session of that user the webmailer gets nothing.

### Where the password is typed

- The Tabbymail password is typed only on a page of the central service,
  never on a page the webmailer delivers. The central service then enables
  the webmailer for this one session; the webmailer's server gets only the
  key for this session, as the target vision says.
- So the operator of a webmailer cannot capture the password by changing a
  page, and a look-alike webmailer gets nothing from the service.

### Device list and locking

- Every running webmailer session is an entry in the user's device list,
  with the name of the webmailer and the start of the session. The entry
  disappears when the session ends.
- Locking a session ends it at once: the service hands out nothing more to
  it and the webmailer discards the keys it holds in memory.
- What the webmailer stores encrypted for the user (mail, search index, mail
  passwords) stays there for the next sign-in; only the user can open it.

### Whom the user trusts

- The operator of the central service, as in the first version (the page
  where the password is typed comes from there).
- The operator of a registered webmailer the user signs in at: during a
  session that operator can read mail, mail passwords and private keys (the
  limit the target vision already accepts). The administrator chose that
  webmailer.
- Accepted limits, like those of a lost device: what was read during a
  session stays read, and a malicious webmailer operator could keep the keys
  of a session in spite of locking. The service guarantees only that it hands
  out nothing more.

## Reasons

- A webmailer is not a program on the user's own computer but someone's
  server that reads during a session. In a family, a club or a small company
  the administrator can judge such a server better than each single user.
- The variant covers the bundled installation too, without forcing it.
- It fits the non-goal "no large hosted offering": one installation, one
  responsible person, no public webmailer for many services.
- An administrator can react to a compromised webmailer by removing it.
- It costs the first version almost nothing (see below).
- Registration protects against look-alike webmailers only if the password
  is never typed on a webmailer's page; a page that captured the password
  would give lasting access to everything, not just one session. Hence the
  sign-in on the page of the central service.

## Consequences for the first version and the SPEC

- An entry in the device list carries the kind of program it stands for; the
  first version knows only the desktop app. The sign-in of programs is laid
  out so that a registered webmailer can be added as a further kind without
  a rebuild.
- Nothing of the webmailer is built in the first version: no registration,
  no session entries.
- For the webmailer milestone: registration in the administrator's web
  interface and as a server command; a sign-in that starts at the webmailer,
  continues on a page of the central service and returns with a session key
  the webmailer's server can use; ending sessions from the service's side
  (locking, removing a webmailer, deactivating or deleting an account).
- How the session key reaches the webmailer's server and what exactly it
  opens is chosen in the SPEC.

## Rejected alternatives

- Any webmailer, run by anyone, connects like a desktop app; the user alone
  decides whom to trust. Most open, but every user has to judge a foreign
  server, a look-alike page would be an ordinary webmailer for the service,
  and the administrator can neither see nor stop anything.
- The webmailer ships as a fixed part of the central service's installation.
  Simplest to operate and no second operator, but the machine of the central
  service then always holds readable keys during sessions, and nobody can
  run the webmailer apart from it. Variant 1 allows the same setup as a
  choice.
- Every user approves webmailers for their own account in the web interface
  of the service. Leaves the judgement with each single user, which suits
  the target group less than a decision by the administrator.
- One webmailer serving several central services. That would be the public
  offering the non-goals rule out.

## Not decided

- Whether a user can remove the data a webmailer stores for them from the
  web interface of the central service.
- Whether a user can switch off webmailer access for their own account.
