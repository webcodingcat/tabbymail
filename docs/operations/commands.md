# Commands

The server program is `tabbymail`. In a source build it runs as
`node packages/service/dist/cli.js` from the repository root.

```
$ node packages/service/dist/cli.js --help
Usage: tabbymail <command> [options]

Commands:
  serve  Start the service: open the database in the data folder, apply migrations and serve the health request and the web interface.

Options:
  --help  Show this help

Configuration is read from the environment: TABBYMAIL_DATA_DIR, TABBYMAIL_BASE_URL, TABBYMAIL_LISTEN.
```

## `serve`

```sh
node packages/service/dist/cli.js serve
```

Starts the service with the settings from [Configuration](configuration.md):

1. creates the data folder if it is missing,
2. opens the database `tabbymail.db` in it and applies any pending
   database changes,
3. serves the health request `/healthz` and the web interface,
4. prints `listening on http://<host>:<port>` when it accepts connections.

It runs until the process is stopped. A configuration error ends it at
once with exit code 1 and the message on stderr.

## `--help`

```sh
node packages/service/dist/cli.js --help
```

Prints the help above and exits with code 0. An unknown command prints
`Unknown command: <command>` and the help on stderr and exits with code 1.
