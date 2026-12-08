# Configuration

The service and every [command](commands.md) read their settings from
environment variables at start. An invalid value stops the program with
exit code 1 and a message on stderr, for example:

```
TABBYMAIL_BASE_URL must be the root of an address, without a path: https://mail.example.org/tabby
```

| Variable                    | Required          | Default             | Meaning                                         |
| --------------------------- | ----------------- | ------------------- | ----------------------------------------------- |
| `TABBYMAIL_BASE_URL`        | yes               | -                   | Public address of the service                   |
| `TABBYMAIL_DATA_DIR`        | no                | `/data`             | Folder for the database and all service files   |
| `TABBYMAIL_LISTEN`          | no                | `0.0.0.0:8080`      | Address and port the service listens on         |
| `TABBYMAIL_SMTP_HOST`       | no                | -                   | SMTP server for mail; empty: no mail is sent    |
| `TABBYMAIL_SMTP_PORT`       | no                | by security         | Port of the SMTP server                         |
| `TABBYMAIL_SMTP_SECURITY`   | no                | `starttls`          | `starttls`, `tls` or `none`                     |
| `TABBYMAIL_SMTP_USER`       | no                | -                   | User name at the SMTP server                    |
| `TABBYMAIL_SMTP_PASSWORD`   | no                | -                   | Password at the SMTP server                     |
| `TABBYMAIL_MAIL_FROM`       | with an SMTP host | -                   | Sender of the service's mails                   |
| `TABBYMAIL_SECRET_KEY`      | no                | file in data folder | Server secret key, 32 bytes in Base64           |
| `TABBYMAIL_TRUSTED_PROXIES` | no                | -                   | Reverse proxies whose client address is trusted |

## `TABBYMAIL_BASE_URL`

The address users and apps reach the service at, starting with `http://`
or `https://`, for example `https://mail.example.org`. The service must be
reached at the root of its address: a path (`https://example.org/mail`),
a query or a fragment is refused.

Invitation links are built from it (`<address>/invite/<token>`). With an
`https://` address the sign-in cookie is marked secure, so browsers send
it only over HTTPS; open the web interface at exactly this address.

## `TABBYMAIL_DATA_DIR`

The folder the service keeps its data in; it is created if missing. It
holds the database `tabbymail.db` and, unless `TABBYMAIL_SECRET_KEY` is
set, the key file `secret.key`. Outside a container, set it to a folder
of your choice; this folder is what you back up (see [Backup](backup.md)).

## `TABBYMAIL_LISTEN`

`<host>:<port>`, for example `127.0.0.1:8080` to accept only local
connections behind a reverse proxy. IPv6 addresses go in brackets:
`[::1]:8080`. Port `0` picks a free port; the line
`listening on http://<host>:<port>` names the one chosen.

## Mail

The service sends invitation mails through an SMTP server you name:

```sh
export TABBYMAIL_SMTP_HOST=smtp.example.org
export TABBYMAIL_SMTP_USER=tabbymail@example.org
export TABBYMAIL_SMTP_PASSWORD='...'
export TABBYMAIL_MAIL_FROM='Tabbymail <tabbymail@example.org>'
```

Without `TABBYMAIL_SMTP_HOST` no mail is sent. The service then prints
`mail is off: TABBYMAIL_SMTP_HOST is empty, invitation links are only shown, not mailed`
at start, and every invitation link is shown to whoever creates it (the
command or the **Administration** page) to pass on by hand. The same
happens when a configured SMTP server refuses a mail: the invitation is
created, and the link is shown with a note that the mail was not sent.

The other mails need mail as well: without it a request for a password
reset link sends nothing (the page answers as always), a change of the
contact address is refused with a note that the confirmation mail could
not be sent, and the notices about password changes, resets and the
second factor are left out. A notice the SMTP server refuses does not
stop the action; the service logs a warning with the error code only.

### `TABBYMAIL_SMTP_HOST`

Host name or address of the SMTP server. Setting it turns mail on and
makes `TABBYMAIL_MAIL_FROM` required.

### `TABBYMAIL_SMTP_SECURITY`

How the connection is protected:

- `starttls` (default): plain connection, upgraded with STARTTLS; the
  service refuses to send if the server does not offer it.
- `tls`: TLS from the first byte.
- `none`: no encryption, for a relay on the same machine or network only.

Any other value is refused:
`TABBYMAIL_SMTP_SECURITY must be starttls, tls or none: ssl`.

### `TABBYMAIL_SMTP_PORT`

Port of the SMTP server, 1 to 65535. Without it the port follows the
security: 587 for `starttls`, 465 for `tls`, 25 for `none`.

### `TABBYMAIL_SMTP_USER` and `TABBYMAIL_SMTP_PASSWORD`

The login at the SMTP server. Without `TABBYMAIL_SMTP_USER` the service
sends without logging in, and `TABBYMAIL_SMTP_PASSWORD` is not used.
Neither the password nor the SMTP server's answers appear in the service's
output.

### `TABBYMAIL_MAIL_FROM`

The sender of the mails, a mail address with or without a name, for
example `Tabbymail <tabbymail@example.org>`. Required when
`TABBYMAIL_SMTP_HOST` is set:

```
TABBYMAIL_MAIL_FROM is required when TABBYMAIL_SMTP_HOST is set, for example Tabbymail <tabbymail@example.org>
```

## `TABBYMAIL_SECRET_KEY`

A secret of the service, 32 random bytes in Base64. Create one with:

```sh
openssl rand -base64 32
```

Usually you leave it unset: at the first start the service creates the
file `secret.key` in the data folder (on Linux and macOS readable only by
its owner) and uses
it from then on. Set the variable to keep the key outside the data folder,
for example in your secret store; it then takes precedence over the file.
Keep the key when you move or restore the service: it also encrypts the
keys of the users' second factors in the database, and with another key
nobody with the second factor on can sign in with a code. A value that is not 32
bytes in Base64 is refused:

```
TABBYMAIL_SECRET_KEY must be 32 bytes in Base64, for example the output of: openssl rand -base64 32
```

## `TABBYMAIL_TRUSTED_PROXIES`

A comma-separated list of addresses or CIDR ranges of reverse proxies in
front of the service, for example `127.0.0.1,10.0.0.0/8`. IPv6 works the
same way (`::1`, `fd00::/8`).

The service limits sign-in attempts per user name and per client address
(see [Sign-in limits](#sign-in-limits)). When a request comes from one of
the listed proxies, the client address is taken from its
`X-Forwarded-For` header. Without the variable, the header is ignored and
the address of the connection counts; behind a proxy that is the proxy's
address for every user, so set this variable when you run the service
behind one. List only proxies you run: a listed address can claim any
client address.

An entry that is not an address or a range is refused:

```
TABBYMAIL_TRUSTED_PROXIES must be a comma-separated list of addresses or CIDR ranges, for example 127.0.0.1,10.0.0.0/8: 10.0.0.0/33
```

## Sign-in limits

These are fixed, not configured:

- A user name is blocked for sign-in after 5 failed attempts within 15
  minutes.
- A client address may try to sign in 20 times within 15 minutes.
- Sign-ins of devices count against the same limits as those of the web
  interface.
- A session in the web interface ends after 30 minutes without activity.

The counters are kept in memory and start from zero when the service
restarts.
