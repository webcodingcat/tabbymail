import { execFile, spawn } from "node:child_process";
import {
  access,
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import {
  _electron as electron,
  type ElectronApplication,
  type Page,
} from "@playwright/test";
import { waitFor, withDeadline } from "./deadline.js";
import { tempDir } from "./temp.js";

export interface InstalledApp {
  executablePath: string;
  uninstall(): Promise<void>;
}

export interface RunningApp {
  electronApp: ElectronApplication;
  window: Page;
  dataDir: string;
  close(): Promise<void>;
}

const ROOT = resolve(import.meta.dirname, "../../..");
const RELEASE = join(ROOT, "packages/desktop/release");
const PRODUCT = "Tabbymail";
const EXECUTABLE = "tabbymail";
const INSTALL_DEADLINE_MS = 60_000;
const LAUNCH_DEADLINE_MS = 30_000;
const CLOSE_DEADLINE_MS = 15_000;

const run = promisify(execFile);

// Runs a program and resolves once it exits with 0, within the deadline.
// `verbatim` passes the arguments unquoted (NSIS needs `/D=` unquoted).
function runProgram(
  file: string,
  args: string[],
  what: string,
  verbatim = false,
): Promise<void> {
  const child = spawn(file, args, {
    stdio: "ignore",
    windowsVerbatimArguments: verbatim,
  });
  const exited = new Promise<void>((done, fail) => {
    child.once("error", fail);
    child.once("exit", (code) => {
      if (code === 0) done();
      else fail(new Error(`${what} exited with ${code}`));
    });
  });
  return withDeadline(exited, INSTALL_DEADLINE_MS, what).catch(
    (error: unknown) => {
      child.kill();
      throw error;
    },
  );
}

async function exists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

// The installer that `pnpm --filter @tabbymail/desktop dist` built for this system.
async function installerPath(): Promise<string> {
  const { version } = JSON.parse(
    await readFile(join(ROOT, "packages/desktop/package.json"), "utf8"),
  ) as { version: string };
  const ext =
    process.platform === "win32"
      ? "exe"
      : process.platform === "darwin"
        ? "dmg"
        : "AppImage";
  // electron-builder names the x64 AppImage after x86_64.
  const arch =
    ext === "AppImage" && process.arch === "x64" ? "x86_64" : process.arch;
  const path = join(RELEASE, `${PRODUCT}-${version}-${arch}.${ext}`);
  if (!(await exists(path))) {
    throw new Error(`no installer at ${path}; build it with the desktop dist`);
  }
  return path;
}

// Installs the desktop app of this system into a temporary folder, without
// elevated rights; uninstall() removes it again.
export async function installApp(): Promise<InstalledApp> {
  const installer = await installerPath();
  const target = await tempDir("tabbymail-install-");
  try {
    if (process.platform === "win32") {
      const dir = join(target.path, PRODUCT);
      // `/D=` must be the last argument and unquoted.
      await runProgram(installer, ["/S", `/D=${dir}`], "installer", true);
      const uninstaller = join(dir, `Uninstall ${EXECUTABLE}.exe`);
      return {
        executablePath: join(dir, `${EXECUTABLE}.exe`),
        async uninstall() {
          await runProgram(uninstaller, ["/currentuser", "/S"], "uninstaller");
          // The uninstaller hands over to a copy of itself and returns early.
          await waitFor(
            async () => !(await exists(uninstaller)),
            INSTALL_DEADLINE_MS,
            "the uninstaller did not finish",
          );
          await target.remove();
        },
      };
    }
    if (process.platform === "darwin") {
      const mount = join(target.path, "mount");
      await mkdir(mount);
      await withDeadline(
        run("hdiutil", [
          "attach",
          "-nobrowse",
          "-readonly",
          "-mountpoint",
          mount,
          installer,
        ]),
        INSTALL_DEADLINE_MS,
        "attaching the dmg",
      );
      const app = join(target.path, `${PRODUCT}.app`);
      try {
        await withDeadline(
          run("ditto", [join(mount, `${PRODUCT}.app`), app]),
          INSTALL_DEADLINE_MS,
          "copying the app",
        );
      } finally {
        await withDeadline(
          run("hdiutil", ["detach", mount]),
          INSTALL_DEADLINE_MS,
          "detaching the dmg",
        );
      }
      return {
        executablePath: join(app, "Contents/MacOS", EXECUTABLE),
        uninstall: () => target.remove(),
      };
    }
    const appImage = join(target.path, `${PRODUCT}.AppImage`);
    await copyFile(installer, appImage);
    await chmod(appImage, 0o755);
    return { executablePath: appImage, uninstall: () => target.remove() };
  } catch (error) {
    await target.remove().catch(() => undefined);
    throw error;
  }
}

// Starts an instance of the installed app with a fresh data folder named
// after `name`. The caller removes `dataDir` after close().
export async function launchApp(
  app: InstalledApp,
  name: string,
): Promise<RunningApp> {
  const dataDir = await mkdtemp(join(tmpdir(), `tabbymail-app-${name}-`));
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  env["TABBYMAIL_APP_DATA_DIR"] = dataDir;
  if (process.platform === "linux") {
    env["APPIMAGE_EXTRACT_AND_RUN"] = "1";
    env["LC_ALL"] = "en_US.UTF-8";
  }

  const electronApp = await electron.launch({
    executablePath: app.executablePath,
    // English interface whatever the system language, for the English labels.
    args: ["--lang=en-US"],
    env,
    timeout: LAUNCH_DEADLINE_MS,
  });
  const close = (): Promise<void> =>
    withDeadline(electronApp.close(), CLOSE_DEADLINE_MS, "closing the app");
  try {
    const window = await electronApp.firstWindow({
      timeout: LAUNCH_DEADLINE_MS,
    });
    return { electronApp, window, dataDir, close };
  } catch (error) {
    await close().catch(() => undefined);
    throw error;
  }
}
