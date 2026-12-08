# Contributing

Thank you for helping with Tabbymail. Set up a checkout as described in
the [README](README.md) and read the [developer guide](docs/dev/README.md)
for the structure of the code.

## Before you open a pull request

```sh
pnpm lint
pnpm build
pnpm test
```

Run `pnpm format` to fix formatting. If your change touches the app or the
service, also run the end-to-end tests (`pnpm test:e2e`, after building the
installer as the developer guide describes); the CI runs them on Windows,
Linux and macOS.

## Rules

- Everything in the repository is English: code, comments, tests, commit
  messages and documentation.
- Add a test for behaviour you add or fix, at the cheapest level that
  proves it; use the helpers in `@tabbymail/testkit`.
- Keep the documentation in `docs/` in step with the code: a new server
  command, option or configuration variable is described in the operation
  guide, or the documentation tests fail.
- Never commit secrets. Local settings go into `.env`, which is ignored;
  `.env.example` lists the names.
- Stage files by name; keep each commit to one change.

## Licence

By contributing you agree that your contribution is licensed under
AGPL-3.0-only, the licence of the project (see [LICENSE](LICENSE)).
