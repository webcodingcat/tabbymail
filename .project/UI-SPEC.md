# UI-SPEC: Tabbymail

Binding rules for everything the user sees. Whoever builds user interface
follows them and invents nothing on top. What is missing here is added before
it is built.

Form of this document: text rules in this file plus screen drafts. The
drafts are real views built from the building blocks with sample data, in
`packages/ui/drafts/`, shown in a browser. The user approved them in phase
02 (manual check APP-04); they are the reference for every view built
later.

## Foundation

- Component library: react-aria-components 1.23 for behaviour and
  accessibility, styled by the project's own CSS with CSS variables; no
  further component or CSS framework
- Reference: eM Client (Windows), Apple Mail (macOS) and Mailcraft
  (Windows, macOS, Linux), as named in IDEA.md, for what a mail program
  offers. The look is a style of its own, calm and modern, copied from
  none of them (decided by the user).

## Colours

- Light and dark mode, both; the default follows the operating system and
  the user can switch in the settings (decided by the user).
- Roles: background, surface, text, muted text, accent, selection, error,
  warning, success, border. Neutral tones are warm greys.
- Accent colour: blue (decided by the user); `#1d5fd1` on light, `#7daaf5`
  on dark as in the approved first draft. The other exact values (warm greys
  and signal colours for light and dark) are those of
  `packages/ui/src/styles/tokens.css`, approved with the drafts.

## Typography

- Typeface: the font of the operating system (`system-ui`); no font is
  shipped (decided by the user).
- Sizes: body text 14 px, small print 12 px, headings 16 and 20 px
  (approved with the drafts).

## Spacing and grid

- Density: one, comfortable: message rows of several lines (sender,
  subject, start of the text) and generous spacing. There is no compact
  setting in the first version; it may follow later (decided by the
  user).
- Spacing in steps of a 4 px base unit; the app window is at least
  960 × 600 (approved with the drafts).

## Building blocks

Every building block is built once in `packages/ui/blocks` and reused in
the app and in the web interface. Which blocks exist and their look are
settled by the approved drafts (sheet "Building blocks").

- Button: primary, secondary, destructive, icon only; states default,
  hover, focus, disabled, busy
- Text field, password field (with show and hide), select, checkbox,
  switch, also with an icon for each state inside the switch (sun and
  moon for light and dark)
- Dialog and confirmation dialog; a destructive confirmation names what is
  lost
- Notice: information, warning, error, success; inline and as a banner
- List row, tree row, toolbar, menu, tab, badge
- Code display for the recovery code: groups of four characters, with copy
  and print
- Empty state, busy indicator

## Views

The names are binding; the user guide uses them. The layout of each view is
the one of its approved draft.

App

The app shows no product name or logo inside its windows, and its content
fills the window to the edge without a frame of its own (decided by the
user).

- Sign-in: a small, narrow window of its own that holds only the form:
  address of the Tabbymail server (no description under the field), user
  name, password and the button; the window grows in height with what it
  shows (an error, the second step). After "Sign in" the code of the
  second factor is asked for in a second step, only when the second
  factor is on; "No access to the authenticator app?" says to sign in to
  the web interface with the recovery code; the main window opens after
  sign-in (decided by the user)
- Unlock: Tabbymail password for an offline start, "Sign out from this
  computer"
- Paused: asks for the new password after a reset without recovery code
- Mail: three columns: folder pane on the left, message list in the
  middle, reading pane on the right (decided by the user). The content of
  a mail follows the app's light or dark mode, adapted to dark in the dark
  mode; a dedicated light/dark switch in the reading pane, shown in both
  modes, shows the mail content light or dark regardless of the app's
  mode. The choice holds for all mails until changed and is kept as a
  setting; Settings offers "like the app", light and dark (decided by the
  user)
- Compose: recipients, subject, editor, attachments, signature, signing
  and encryption state
- Search results
- Mailboxes: list, add, edit
- Signatures
- Keys: own keys, recipient keys
- Devices: locking is called "Remove" ("Entfernen"); the device leaves the
  list, and no state "locked" is shown, here and in "My devices" of the
  web interface (decided by the user)
- Settings, with the language switch

Web interface

- Account setup (from an invitation), with the recovery code
- Sign-in: user name and password first; the code of the second factor
  in a second step after "Sign in", only when the second factor is on,
  with "No access to the authenticator app? Use the recovery code" as the
  alternative; after a sign-in with the recovery code a new recovery code
  is shown and a new second factor is connected before anything else
  (decided by the user)
- My account: password, contact address, second factor, recovery code,
  language switch
- Confirm contact address (from the link sent to the new address)
- My devices
- Forgot password: request, reset with recovery code, reset without
- Administration: accounts, invite

## Behaviour

- Busy, empty and error states use the same building blocks everywhere; an
  error says what happened and what the user can do, in the interface
  language.
- Nothing destructive happens without a confirmation dialog.
- Keyboard and accessibility: every function is reachable by keyboard,
  focus is always visible, every control has an accessible name, lists and
  trees follow the keyboard patterns of react-aria-components. Keyboard
  shortcuts of the app are the usual ones of desktop mail programs
  (Ctrl or Cmd with N new mail, R reply, Shift+R reply to all, L forward,
  F search, Enter to send with Ctrl or Cmd, Delete to delete); they cannot
  be changed and there are no single-key shortcuts (decided by the user).
  Ctrl or Cmd with comma opens the settings; the full list is the
  approved sheet "Keyboard shortcuts" of the drafts.
- HTML mail is shown in its own frame and never changes the look of the
  app; only its own colours follow the light or dark choice of the
  reading pane.

## Language of the interface

- German and English. German avoids addressing the user ("Passwort
  eingeben"); where a sentence cannot do without, it uses the informal
  "du" (decided by the user).
- Short, plain sentences; no technical terms where an everyday word
  exists. The same thing has the same name everywhere ("device", "mailbox",
  "recovery code"). The central service is called "Tabbymail server"
  ("Tabbymail Server" in German) everywhere in the interface and the user
  documentation (decided by the user). There is one "recovery code"
  ("Wiederherstellungscode") per account; it also replaces a lost second
  factor (decided by the user).
