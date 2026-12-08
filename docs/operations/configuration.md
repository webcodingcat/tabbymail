# Configuration

The service reads its settings from environment variables at start. An
invalid value stops the program with exit code 1 and a message on stderr,
for example:

```
TABBYMAIL_BASE_URL must be the root of an address, without a path: https://mail.example.org/tabby
```

| Variable             | Required | Default        | Meaning                                       |
| -------------------- | -------- | -------------- | --------------------------------------------- |
| `TABBYMAIL_BASE_URL` | yes      | -              | Public address of the service                 |
| `TABBYMAIL_DATA_DIR` | no       | `/data`        | Folder for the database and all service files |
| `TABBYMAIL_LISTEN`   | no       | `0.0.0.0:8080` | Address and port the service listens on       |

## `TABBYMAIL_BASE_URL`

The address users and apps reach the service at, starting with `http://`
or `https://`, for example `https://mail.example.org`. The service must be
reached at the root of its address: a path (`https://example.org/mail`),
a query or a fragment is refused.

## `TABBYMAIL_DATA_DIR`

The folder the service keeps its data in; it is created if missing. It
holds the database `tabbymail.db`. Outside a container, set it to a
folder of your choice; this folder is what you back up (see
[Backup](backup.md)).

## `TABBYMAIL_LISTEN`

`<host>:<port>`, for example `127.0.0.1:8080` to accept only local
connections behind a reverse proxy. IPv6 addresses go in brackets:
`[::1]:8080`. Port `0` picks a free port; the line
`listening on http://<host>:<port>` names the one chosen.
