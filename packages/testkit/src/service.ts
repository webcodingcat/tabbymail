import { spawn } from "node:child_process";
import { join, resolve } from "node:path";
import { withDeadline } from "./deadline.js";
import { tempDir } from "./temp.js";

export interface RunningService {
  url: string;
  dataDir: string;
  stop(): Promise<void>;
}

const ROOT = resolve(import.meta.dirname, "../../..");
const CLI = join(ROOT, "packages/service/dist/cli.js");
const START_DEADLINE_MS = 15_000;
const STOP_DEADLINE_MS = 10_000;

// Spawns the built service program on a temporary data folder and a free
// local port; resolves once it prints its listening line.
export async function startService(
  options: { env?: Record<string, string> } = {},
): Promise<RunningService> {
  const data = await tempDir("tabbymail-service-");
  const child = spawn(process.execPath, [CLI, "serve"], {
    env: {
      ...process.env,
      TABBYMAIL_DATA_DIR: data.path,
      TABBYMAIL_BASE_URL: "http://127.0.0.1/",
      TABBYMAIL_LISTEN: "127.0.0.1:0",
      ...options.env,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const exited = new Promise<void>((done) => {
    if (child.exitCode !== null) done();
    else child.once("exit", () => done());
  });

  const stop = async (): Promise<void> => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await withDeadline(exited, STOP_DEADLINE_MS, "stopping the service");
    await data.remove();
  };

  let stdout = "";
  let stderr = "";
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    stderr += chunk;
  });
  const listening = new Promise<string>((done, fail) => {
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
      const match = /^listening on (http:\/\/\S+)$/m.exec(stdout);
      if (match?.[1]) done(match[1]);
    });
    child.once("error", fail);
    child.once("exit", (code) => {
      fail(new Error(`the service exited with ${code}: ${stderr.trim()}`));
    });
  });

  try {
    const url = await withDeadline(
      listening,
      START_DEADLINE_MS,
      "starting the service",
    );
    return { url, dataDir: data.path, stop };
  } catch (error) {
    await stop().catch(() => undefined);
    throw error;
  }
}
