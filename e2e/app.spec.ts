import { readdir, realpath, rm } from "node:fs/promises";
import { relative, isAbsolute } from "node:path";
import { expect, test } from "@playwright/test";
import { ENGINE_VERSION } from "@tabbymail/engine";
import {
  installApp,
  launchApp,
  startMailServer,
  startService,
  type InstalledApp,
  type MailServer,
  type RunningApp,
  type RunningService,
} from "@tabbymail/testkit";

const MAIL_USER = "alice@example.test";
const MAIL_PASSWORD = "app-test-password";
const STEP_TIMEOUT = 15_000;

function isInside(folder: string, path: string): boolean {
  const rel = relative(folder, path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

test.describe("app", () => {
  let service: RunningService | undefined;
  let mail: MailServer | undefined;
  let installed: InstalledApp | undefined;
  const apps: RunningApp[] = [];

  test.beforeAll(async () => {
    test.setTimeout(100_000);
    [service, mail, installed] = await Promise.all([
      startService(),
      startMailServer({ [MAIL_USER]: MAIL_PASSWORD }),
      installApp(),
    ]);
    const app = installed;
    apps.push(
      ...(await Promise.all([
        launchApp(app, "first"),
        launchApp(app, "second"),
      ])),
    );
  });

  test.afterAll(async () => {
    test.setTimeout(60_000);
    await Promise.allSettled(apps.map((app) => app.close()));
    await Promise.allSettled([
      installed?.uninstall(),
      service?.stop(),
      mail?.stop(),
      ...apps.map((app) =>
        rm(app.dataDir, {
          recursive: true,
          force: true,
          maxRetries: 10,
          retryDelay: 200,
        }),
      ),
    ]);
  });

  test("APP_01", async () => {
    if (!service || !mail || apps.length !== 2) throw new Error("setup failed");
    const serviceUrl = service.url;

    expect(await mail.canLogin(MAIL_USER, MAIL_PASSWORD)).toBe(true);

    await Promise.all(
      apps.map(async (app) => {
        const { window } = app;
        await window
          .getByLabel("Tabbymail server")
          .fill(serviceUrl, { timeout: STEP_TIMEOUT });
        await window
          .getByRole("button", { name: "Check" })
          .click({ timeout: STEP_TIMEOUT });
        const status = window.getByRole("status");
        await expect(status).toContainText(`Engine ${ENGINE_VERSION}`, {
          timeout: STEP_TIMEOUT,
        });
        await expect(status).toContainText(
          "Tabbymail server: ok, database: ok",
          {
            timeout: STEP_TIMEOUT,
          },
        );
      }),
    );

    const [first, second] = apps as [RunningApp, RunningApp];
    const firstDir = await realpath(first.dataDir);
    const secondDir = await realpath(second.dataDir);
    expect(isInside(firstDir, secondDir) || isInside(secondDir, firstDir)).toBe(
      false,
    );

    for (const [app, own] of [
      [first, firstDir],
      [second, secondDir],
    ] as const) {
      expect(await readdir(own)).not.toHaveLength(0);
      const written = await app.electronApp.evaluate(({ app: electron }) => [
        electron.getPath("userData"),
        electron.getPath("sessionData"),
      ]);
      for (const path of written) {
        expect(isInside(own, await realpath(path).catch(() => path))).toBe(
          true,
        );
      }
    }
  });
});
