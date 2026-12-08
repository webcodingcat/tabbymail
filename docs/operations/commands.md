# Commands

The server program is `tabbymail`. In a source build it runs as
`node packages/service/dist/cli.js` from the repository root. Every command
reads the [configuration](configuration.md) from the environment, so run
the account commands with the same `TABBYMAIL_DATA_DIR` and
`TABBYMAIL_BASE_URL` as the service. They work while the service runs.

```
$ node packages/service/dist/cli.js --help
Usage: tabbymail <command> [arguments] [options]

Commands:
  serve                                             Start the service: open the database in the data folder, apply migrations and serve the API, the health request and the web interface.
  create-admin <user> <address> [--language de|en]  Invite a user with the administrator right; prints the invitation link and mails it when mail is configured.
  invite <user> <address> [--language de|en]        Invite a user; prints the invitation link and mails it when mail is configured.
  accounts                                          List the accounts with user name, state, administrator right and contact address.
  deactivate <user>                                 Deactivate an account and end its sessions.
  reactivate <user>                                 Reactivate a deactivated account.
  grant-admin <user>                                Give an account the administrator right.
  revoke-admin <user>                               Remove the administrator right from an account.
  delete <user> [--yes]                             Delete an account with all its data; without --yes it only says what would be lost.

Options:
  --help      Show this help
  --language  Language of the invitation mail, de or en (default en)
  --yes       Confirm the deletion

Accounts are named by their user name.
Configuration is read from the environment: TABBYMAIL_DATA_DIR, TABBYMAIL_BASE_URL, TABBYMAIL_LISTEN, TABBYMAIL_SMTP_HOST, TABBYMAIL_SMTP_PORT, TABBYMAIL_SMTP_SECURITY, TABBYMAIL_SMTP_USER, TABBYMAIL_SMTP_PASSWORD, TABBYMAIL_MAIL_FROM, TABBYMAIL_SECRET_KEY, TABBYMAIL_TRUSTED_PROXIES.
```

Every command exits with code 0 on success and 1 on an error, with the
message on stderr. An unknown command, or a command with the wrong number
of arguments, prints `Unknown command: <command>` and the help. An option
the command does not take is refused, for example
`accounts has no option --yes`.

## `serve`

```sh
node packages/service/dist/cli.js serve
```

```
mail is off: TABBYMAIL_SMTP_HOST is empty, invitation links are only shown, not mailed
listening on http://127.0.0.1:8080
```

Starts the service:

1. creates the data folder if it is missing,
2. opens the database `tabbymail.db` in it and applies any pending
   database changes,
3. reads the server secret key, or creates the file `secret.key` in the
   data folder at the first start (see
   [`TABBYMAIL_SECRET_KEY`](configuration.md#tabbymail_secret_key)),
4. serves the API under `/api/v1`, the health request `/healthz` and the
   web interface,
5. prints `listening on http://<host>:<port>` when it accepts connections.

The line `mail is off: ...` appears only when no SMTP server is
configured. The service runs until it gets SIGINT (Ctrl+C) or SIGTERM. A
configuration error ends it at once with exit code 1.

## `create-admin`

```sh
node packages/service/dist/cli.js create-admin alice alice@example.org
```

```
Invitation for alice created, valid for 7 days:
https://mail.example.org/invite/GmNni6B1bskh19WnzutRYwAnOhB8VIdo_nyJkoLPCrE
Mail is not configured; pass the link on yourself.
```

Invites a user who gets the administrator right. Use it for the first
administrator of a new installation; after that, administrators can invite
from the **Administration** page of the web interface. The user opens the
link and sets up the account (see the user guide
[Set up your account](../user/set-up-account.md)).

- `<user>`: the user name, 1 to 64 lower-case letters, digits, dots,
  dashes or underscores; capitals are turned into lower case.
- `<address>`: the contact address the invitation goes to.
- `--language de|en`: language of the invitation mail, `en` by default.

The link is printed on its own line and works once, for 7 days. When mail
is configured, the link is also mailed to the address:

```
Invitation for erin created, valid for 7 days:
https://mail.example.org/invite/h4E6MlMCEu8unqG3tmjBVkV6If2j8oak8pYE_is1hwA
The link was mailed to erin@example.org.
```

If the SMTP server refuses the mail, the invitation is still created and
the command says `The mail could not be sent; pass the link on yourself.`

Inviting a user name that is still only invited replaces its invitation:
the old link stops working. A user name whose account is already set up
is refused.

## `invite`

```sh
node packages/service/dist/cli.js invite bob bob@example.org --language de
```

Same as `create-admin`, without the administrator right.

## `accounts`

```sh
node packages/service/dist/cli.js accounts
```

```
USER   STATE    RIGHT          CONTACT ADDRESS
alice  invited  administrator  alice@example.org
bob    invited  -              bob@example.org
```

Lists all accounts. The state is `invited` (the link was not used yet),
`active` or `deactivated`. With no accounts it prints `No accounts.`

## `deactivate`

```sh
node packages/service/dist/cli.js deactivate bob
```

```
bob is deactivated; its sessions ended.
```

Deactivates a set-up account: it can no longer sign in, and anyone signed
in with it is signed out. Its devices are refused from the next request
on; a connection a device holds open ends within about 30 seconds. Its
data stays, and its devices continue after `reactivate`. An account that
is only invited keeps its state: the command says so, changes nothing and exits with 1;
withdraw an invitation with `delete`.

## `reactivate`

```sh
node packages/service/dist/cli.js reactivate bob
```

```
bob is active again.
```

Lets a deactivated account sign in again. For an account that is not
deactivated it says so, changes nothing and exits with 1.

## `grant-admin`

```sh
node packages/service/dist/cli.js grant-admin bob
```

```
bob is an administrator.
```

Gives the account the administrator right: it sees **Administration** in
the web interface.

## `revoke-admin`

```sh
node packages/service/dist/cli.js revoke-admin bob
```

```
bob is no longer an administrator.
```

Removes the administrator right. Unlike the web interface, the commands
also act on the last active administrator, so an operator can always
repair the accounts from the server.

## `delete`

```sh
node packages/service/dist/cli.js delete bob
```

```
Deleting bob withdraws its invitation; the link stops working.
Nothing was changed. Add --yes to delete.
```

Without `--yes` the command only says what would be lost and exits with
code 1. For a set-up account the message is
`Deleting bob removes the account and all its data for good; it cannot sign in again.`

```sh
node packages/service/dist/cli.js delete bob --yes
```

```
bob is deleted.
```

`--yes` deletes the account with everything the service keeps for it; an
invitation is withdrawn. The user name becomes free again.

A user name that does not exist gives `No account with the user name bob`
and exit code 1, here and for the commands above.

## `--help`

```sh
node packages/service/dist/cli.js --help
```

Prints the help above and exits with code 0.
