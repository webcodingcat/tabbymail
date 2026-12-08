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
For now it is a placeholder page that derives keys from a password and
shows how long the derivation took.
