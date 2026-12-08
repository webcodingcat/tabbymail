# Decision: forgotten password and recovery of the synced data

Status: decided by the user on 2026-12-08, during the idea interview.

## Question

A user who forgot the Tabbymail password gets a reset link by mail and sets a
new password. The link cannot open the synced data, because that data is
encrypted with a key that only the old password opens. What happens to the
synced data (mailbox definitions, signatures, settings, PGP and S/MIME keys,
recipient keys, mail passwords), and is there a recovery code?

## Decision

Recovery code, plus a safe rescue through a device that is still signed in
("variant 4" in the discussion).

### Recovery code

- At account setup the user gets a recovery code once, to keep (printout,
  password manager). The service never stores it in a readable form; the
  administrator never sees it.
- Reset link + recovery code: the user sets a new password, all synced data
  stays, all devices stay signed in and keep working. The sessions in the web
  interface end.
- The code is valid once. After it was used, the service shows a new one at
  once.
- A normal password change leaves the code valid. In the web interface the
  user can create a new code at any time (with password and, if switched on,
  second factor); the old one then expires.

### Reset link without the recovery code

- The account starts empty at the service: the stored synced data is
  discarded.
- The signed-in devices are not wiped but paused: they get no data and send
  none.
- A paused device asks for the new password. Only after the user typed the
  new password on that device does it upload its state again, encrypted with
  the new password. The device never uploads by itself.
- If several devices hold different states, the device that uploads first
  wins; the others take over its state.
- After such a reset the user gets a new recovery code.

### Second factor

- If the second factor is switched on, the reset link requires it for the
  empty restart. A reset with the recovery code needs no code of the second
  factor; the second factor then has to be connected anew (changed later
  by the user: the recovery code of the account also replaces a lost
  second factor, and there are no separate recovery codes of the second
  factor any more; see DECISIONS.md "One recovery code for data and second
  factor").
- A user who lost the password, the second factor and the recovery code
  cannot reset: the administrator deletes the account and invites the user
  again.

### Devices and the offline lock

- A device takes over the new password by itself the next time it reaches
  the service; the user does not have to type it there (except on a paused
  device, see above).
- Until then the device still opens offline with the old password. Accepted
  limit: a device that never goes online again keeps opening with the old
  password; a user who forgot the old password has to bring the device online
  first.

### Administrator

- The administrator cannot set a password and never sees the recovery code.
- Whoever controls the server or the user's mailbox can obtain a reset link,
  but with it reaches at most an empty account. The link alone never releases
  data. This keeps the non-goal "no way for an administrator to get into a
  user's account or encrypted data alone".
- What such an attacker can still do: lock the user out and empty the state
  at the service. The data stays on the user's device; the user resets again
  and restores it from there.

## Reasons

- The reset link only proves access to the mailbox. In a self-hosted setup
  the administrator often runs the mail server too, and the service creates
  the link itself, so the link must never be enough to get data.
- With the recovery code alone, a user who lost both password and code would
  lose the private PGP and S/MIME keys for good, although they still lay
  intact on the user's own computer; old encrypted mail would stay
  unreadable. The device rescue closes this gap.
- The rescue is safe because the device uploads only after the new password
  was typed on it: an attacker who triggered the reset chose a password the
  user's device never learns.

## Consequences for the SPEC

- The password does not encrypt the synced data directly: it opens an
  account key, and the recovery code opens the same account key
  independently. Password change and reset with code re-wrap that key; the
  data is not re-encrypted.
- A reset without the code creates a new account key; devices need a
  "paused" state and a re-upload under the new key.
- The offline lock of a device must be able to follow a password change
  without the password being typed on that device.
- Form and length of the recovery code and how the user confirms having
  saved it are chosen in the SPEC.

## Rejected alternatives

- Recovery code only; without the code the account starts empty and all
  devices are signed out and wiped. Simplest and safe, but loses private
  keys for good that were still on the user's device.
- A signed-in device uploads its state again automatically after a reset.
  Convenient, but whoever controls only the mailbox (or the administrator)
  requests a reset, sets a password of their own and receives keys and mail
  passwords once a device uploads. Breaks the non-goal.
- No reset at all without the code; the administrator deletes the account
  and invites again. Same result as an empty restart, only with waiting for
  the administrator, and the mailed link would be useless without the code.
- A second key deposited with the administrator. Contradicts the non-goal
  directly.

## Not decided

- Whether a signed-in device may still rescue its data when the user lost
  the password, the second factor and the recovery code, and the
  administrator deletes and re-invites the account. As decided, it does not.
