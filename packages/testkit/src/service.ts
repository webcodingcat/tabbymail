import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { withDeadline } from "./deadline.js";
import { tempDir } from "./temp.js";

export interface RunningService {
  url: string;
  dataDir: string;
  stop(): Promise<void>;
}

const ROOT = resolve(import.meta.dirname, "../../..");
export const CLI = join(ROOT, "packages/service/dist/cli.js");
const START_DEADLINE_MS = 15_000;
const STOP_DEADLINE_MS = 10_000;

// The environment each running service was started with, for runCommand.
const environments = new WeakMap<RunningService, NodeJS.ProcessEnv>();

export function serviceEnv(service: RunningService): NodeJS.ProcessEnv {
  const env = environments.get(service);
  if (!env) throw new Error("the service was not started by startService");
  return env;
}

// Asks the system for a free local port and releases it again.
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", done);
  });
  const address = server.address();
  await new Promise<void>((done) => server.close(() => done()));
  if (address === null || typeof address === "string") {
    throw new Error("no free local port");
  }
  return address.port;
}

// Spawns the built service program on a temporary data folder and a free
// local port, which is also its public address, so printed and mailed links
// open the running service; resolves once it prints its listening line.
export async function startService(
  options: { env?: Record<string, string> } = {},
): Promise<RunningService> {
  const data = await tempDir("tabbymail-service-");
  const port = await freePort();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    TABBYMAIL_DATA_DIR: data.path,
    TABBYMAIL_BASE_URL: `http://127.0.0.1:${port}/`,
    TABBYMAIL_LISTEN: `127.0.0.1:${port}`,
    ...options.env,
  };
  const child = spawn(process.execPath, [CLI, "serve"], {
    env,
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
    const service: RunningService = { url, dataDir: data.path, stop };
    environments.set(service, env);
    return service;
  } catch (error) {
    await stop().catch(() => undefined);
    throw error;
  }
}
