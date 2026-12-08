import { spawn } from "node:child_process";
import { withDeadline } from "./deadline.js";
import { CLI, serviceEnv, type RunningService } from "./service.js";

const COMMAND_DEADLINE_MS = 15_000;

// Runs the built server program with a command (for example
// `["invite", "anna", "anna@example.test"]`) on the running service's data
// folder and environment; resolves with its exit code and output.
export async function runCommand(
  service: RunningService,
  args: string[],
): Promise<{ code: number; stdout: string; stderr: string }> {
  const child = spawn(process.execPath, [CLI, ...args], {
    env: serviceEnv(service),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
  });
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    stderr += chunk;
  });
  const finished = new Promise<number>((done, fail) => {
    child.once("error", fail);
    child.once("close", (code) => done(code ?? 1));
  });
  try {
    const code = await withDeadline(
      finished,
      COMMAND_DEADLINE_MS,
      `the command ${args.join(" ")}`,
    );
    return { code, stdout, stderr };
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
}
