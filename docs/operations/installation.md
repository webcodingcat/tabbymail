# Installation

Tabbymail's service is installed from a source build for now; a container
image is not published yet.

## Requirements

- Node.js 24 and pnpm 12 (`npm install -g pnpm@12`)
- Git
- No administrator rights and no C++ build chain; the native modules ship
  prebuilt binaries for Windows, Linux and macOS.

## Build

```sh
git clone https://github.com/webcodingcat/tabbymail.git
cd tabbymail
pnpm install
pnpm build
```

`pnpm build` builds the service program and the web interface it delivers.

## Start

Set the public address and a data folder, then start the service:

```sh
export TABBYMAIL_BASE_URL=https://mail.example.org
export TABBYMAIL_DATA_DIR=/var/lib/tabbymail
node packages/service/dist/cli.js serve
```

When it is ready, the service prints one line:

```
listening on http://0.0.0.0:8080
```

At the first start it creates the data folder and the database
`tabbymail.db` in it. All settings are described in
[Configuration](configuration.md), the program in [Commands](commands.md).

## Check

```sh
curl -s http://127.0.0.1:8080/healthz
```

```
{"status":"ok","database":"ok"}
```

This answer comes with status `200`. When the database cannot be reached
the answer is `503` with
`{"status":"error","database":"unreachable"}`; the status code alone is
enough for monitoring.

The service also delivers the web interface at the root of its address.

## Behind a reverse proxy

Put the service behind a reverse proxy that terminates HTTPS and forwards
the whole address to it. Devices keep a long-lived connection open at
`/api/v1/sync/events` to learn of changes at once. For that path the proxy
must:

- pass the response on as it arrives, without buffering it (the service
  sends `X-Accel-Buffering: no`, which nginx honours on its own);
- keep an idle connection open for more than 30 seconds: the service
  writes a heartbeat every 25 seconds.

A device whose connection is cut reconnects, but changes then reach it
late. Set [`TABBYMAIL_TRUSTED_PROXIES`](configuration.md#tabbymail_trusted_proxies)
to the proxy's address so sign-in limits count real client addresses.

## First administrator

A new installation has no accounts. Invite the first administrator with
the same settings the service runs with:

```sh
node packages/service/dist/cli.js create-admin alice alice@example.org
```

```
Invitation for alice created, valid for 7 days:
https://mail.example.org/invite/GmNni6B1bskh19WnzutRYwAnOhB8VIdo_nyJkoLPCrE
Mail is not configured; pass the link on yourself.
```

The link works once, for 7 days. Open it in a browser to choose a
password and save the recovery code (see
[Set up your account](../user/set-up-account.md)), then sign in at
`<address>/login`. From there the administrator invites everyone else on
the **Administration** page (see [Administration](../user/administration.md)).
To have invitations mailed, configure [mail](configuration.md#mail).
