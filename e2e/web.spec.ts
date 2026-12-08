import { expect, test, type Locator, type Page } from "@playwright/test";
import { ServiceClient } from "@tabbymail/core";
import {
  runCommand,
  startService,
  type RunningService,
} from "@tabbymail/testkit";

const ADMIN = "admin";
const ADMIN_PASSWORD = "admin-test-password";
const USER_PASSWORD = "user-test-password";
const STEP_TIMEOUT = 15_000;
// Key derivation (Argon2id in the browser worker) takes longer than a click.
const DERIVE_TIMEOUT = 45_000;
const CODE_PATTERN = /[A-Z2-7]{4}(?:\s*[A-Z2-7]{4}){7}/;

function linkFrom(stdout: string): string {
  const match = /^(https?:\/\/\S+\/invite\/\S+)$/m.exec(stdout);
  if (!match?.[1]) throw new Error(`no invitation link in: ${stdout}`);
  return match[1];
}

function tokenOf(link: string): string {
  const token = new URL(link).pathname.split("/").pop();
  if (!token) throw new Error(`no token in ${link}`);
  return token;
}

// Invites a user with the server program and returns the printed link.
async function invite(
  service: RunningService,
  args: string[],
): Promise<string> {
  const result = await runCommand(service, args);
  if (result.code !== 0) {
    throw new Error(`${args[0]} exited with ${result.code}: ${result.stderr}`);
  }
  return linkFrom(result.stdout);
}

// Accepts an invitation in Node, so the account is active without the browser.
async function activate(
  service: RunningService,
  link: string,
  password: string,
): Promise<void> {
  const client = new ServiceClient({ baseUrl: service.url });
  await client.acceptInvitation(tokenOf(link), password, "en");
}

async function signIn(
  page: Page,
  service: RunningService,
  username: string,
  password: string,
): Promise<void> {
  await page.goto(`${service.url}/login`, { timeout: STEP_TIMEOUT });
  await page
    .getByLabel("User name", { exact: true })
    .fill(username, { timeout: STEP_TIMEOUT });
  await page
    .getByLabel("Password", { exact: true })
    .fill(password, { timeout: STEP_TIMEOUT });
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .click({ timeout: STEP_TIMEOUT });
  await expect(page).not.toHaveURL(/\/login/, { timeout: DERIVE_TIMEOUT });
  await expect(page.getByText("Sign out", { exact: true })).toBeVisible({
    timeout: STEP_TIMEOUT,
  });
}

test.describe("web", () => {
  let service: RunningService | undefined;

  test.beforeAll(async () => {
    test.setTimeout(60_000);
    service = await startService();
    const link = await invite(service, [
      "create-admin",
      ADMIN,
      "admin@example.test",
    ]);
    await activate(service, link, ADMIN_PASSWORD);
  });

  test.afterAll(async () => {
    test.setTimeout(30_000);
    await service?.stop();
  });

  test("REC_01", async ({ page }) => {
    if (!service) throw new Error("setup failed");
    const link = await invite(service, [
      "invite",
      "carol",
      "carol@example.test",
    ]);

    await page.goto(link, { timeout: STEP_TIMEOUT });
    await page
      .getByLabel("Password", { exact: true })
      .fill(USER_PASSWORD, { timeout: STEP_TIMEOUT });
    await page
      .getByLabel("Repeat password", { exact: true })
      .fill(USER_PASSWORD, { timeout: STEP_TIMEOUT });
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click({ timeout: STEP_TIMEOUT });

    const display = page.getByRole("region", { name: "Recovery code" });
    await expect(display).toHaveCount(1, { timeout: DERIVE_TIMEOUT });
    await expect(display).toContainText(CODE_PATTERN, {
      timeout: STEP_TIMEOUT,
    });
    const shown = CODE_PATTERN.exec(
      await display.innerText({ timeout: STEP_TIMEOUT }),
    );
    if (!shown) throw new Error("no recovery code shown");
    const code = shown[0].replace(/\s+/g, "");
    expect(code).toHaveLength(32);
    const lastGroup = code.slice(-4);
    const wrongGroup = lastGroup === "AAAA" ? "BBBB" : "AAAA";

    const finish = page.getByRole("button", { name: "Finish", exact: true });
    const saved = page.getByLabel(
      "I have saved the recovery code somewhere safe.",
    );
    const group = page.getByLabel("Last group of the code", { exact: true });
    await expect(finish).toBeDisabled({ timeout: STEP_TIMEOUT });
    await group.fill(lastGroup, { timeout: STEP_TIMEOUT });
    await expect(finish).toBeDisabled({ timeout: STEP_TIMEOUT });
    await group.fill("", { timeout: STEP_TIMEOUT });
    await saved.check({ timeout: STEP_TIMEOUT });
    await expect(finish).toBeDisabled({ timeout: STEP_TIMEOUT });
    await group.fill(lastGroup.slice(0, 3), { timeout: STEP_TIMEOUT });
    await expect(finish).toBeDisabled({ timeout: STEP_TIMEOUT });

    await group.fill(wrongGroup, { timeout: STEP_TIMEOUT });
    await finish.click({ timeout: STEP_TIMEOUT });
    await expect(
      page.getByText(
        "These are not the last four characters of the code. Look at the code again.",
      ),
    ).toBeVisible({ timeout: STEP_TIMEOUT });
    await expect(display).toBeVisible({ timeout: STEP_TIMEOUT });

    await group.fill(lastGroup, { timeout: STEP_TIMEOUT });
    await finish.click({ timeout: STEP_TIMEOUT });
    await expect(page).toHaveURL(/\/login$/, { timeout: STEP_TIMEOUT });

    const expectCodeHidden = async (): Promise<void> => {
      const text = (await page.locator("body").innerText()).replace(/\s+/g, "");
      expect(text).not.toContain(code);
      expect(await page.content()).not.toContain(code);
    };
    await expectCodeHidden();

    await page.goto(link, { timeout: STEP_TIMEOUT });
    await expect(
      page.getByText("Invitation no longer valid", { exact: true }),
    ).toBeVisible({ timeout: STEP_TIMEOUT });
    await expect(
      page.getByRole("region", { name: "Recovery code" }),
    ).toHaveCount(0);
    await expectCodeHidden();

    await signIn(page, service, "carol", USER_PASSWORD);
    await expectCodeHidden();
  });

  test("ACC_09", async ({ page }) => {
    if (!service) throw new Error("setup failed");
    const activeService = service;
    await activate(
      activeService,
      await invite(activeService, ["invite", "bob", "bob@example.test"]),
      USER_PASSWORD,
    );

    await signIn(page, activeService, ADMIN, ADMIN_PASSWORD);
    await page.goto(`${activeService.url}/admin`, { timeout: STEP_TIMEOUT });

    const list = page.getByRole("grid", { name: "Accounts" });
    const row = (name: string): Locator =>
      list
        .getByRole("row")
        .filter({ has: page.getByText(name, { exact: true }) });
    const badge = (name: string, text: string): Locator =>
      row(name).getByText(text, { exact: true });
    const lastAdminLine =
      "Last administrator: cannot be deactivated, deleted or demoted.";

    await expect(badge(ADMIN, "Active")).toBeVisible({ timeout: STEP_TIMEOUT });
    await expect(badge(ADMIN, "Administrator")).toBeVisible();
    await expect(row(ADMIN)).toContainText(lastAdminLine);
    await expect(
      row(ADMIN).getByRole("button", { name: `Actions for ${ADMIN}` }),
    ).toHaveCount(0);
    await expect(badge("bob", "Active")).toBeVisible();
    await expect(badge("bob", "Administrator")).toHaveCount(0);
    await expect(row("bob")).not.toContainText(lastAdminLine);

    await page
      .getByLabel("User name", { exact: true })
      .fill("dave", { timeout: STEP_TIMEOUT });
    await page
      .getByLabel("Contact address", { exact: true })
      .fill("dave@example.test", { timeout: STEP_TIMEOUT });
    await page
      .getByRole("button", { name: "Send invitation", exact: true })
      .click({ timeout: STEP_TIMEOUT });
    const inviteLink = page.getByLabel("Invitation link", { exact: true });
    await expect(inviteLink).toHaveValue(
      new RegExp(
        `^${activeService.url.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/invite/\\S+$`,
      ),
      { timeout: STEP_TIMEOUT },
    );
    await expect(badge("dave", "Invited")).toBeVisible({
      timeout: STEP_TIMEOUT,
    });

    const choose = async (name: string, action: string): Promise<void> => {
      await row(name)
        .getByRole("button", { name: `Actions for ${name}` })
        .click({ timeout: STEP_TIMEOUT });
      await page
        .getByRole("menuitem", { name: action, exact: true })
        .click({ timeout: STEP_TIMEOUT });
    };
    const confirm = async (
      role: "dialog" | "alertdialog",
      title: string,
      action: string,
    ): Promise<void> => {
      const dialog = page.getByRole(role, { name: title });
      await dialog
        .getByRole("button", { name: action, exact: true })
        .click({ timeout: STEP_TIMEOUT });
      await expect(dialog).toHaveCount(0, { timeout: STEP_TIMEOUT });
    };

    await choose("bob", "Deactivate");
    await confirm("dialog", "Deactivate bob?", "Deactivate");
    await expect(badge("bob", "Deactivated")).toBeVisible({
      timeout: STEP_TIMEOUT,
    });

    await choose("bob", "Reactivate");
    await expect(badge("bob", "Active")).toBeVisible({ timeout: STEP_TIMEOUT });

    await choose("bob", "Make administrator");
    await expect(badge("bob", "Administrator")).toBeVisible({
      timeout: STEP_TIMEOUT,
    });

    await choose("bob", "Remove administrator right");
    await confirm(
      "dialog",
      "Remove the administrator right of bob?",
      "Remove administrator right",
    );
    await expect(badge("bob", "Administrator")).toHaveCount(0, {
      timeout: STEP_TIMEOUT,
    });

    await choose("bob", "Delete");
    await confirm("alertdialog", "Delete bob?", "Delete");
    await expect(row("bob")).toHaveCount(0, { timeout: STEP_TIMEOUT });
    await expect(badge(ADMIN, "Administrator")).toBeVisible();
  });
});
