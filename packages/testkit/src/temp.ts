import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface TempDir {
  path: string;
  remove(): Promise<void>;
}

// Windows keeps files locked briefly after a process ends, so the removal
// is retried until it succeeds or the deadline passes.
const REMOVE_DEADLINE_MS = 15_000;

async function removeWithRetry(path: string): Promise<void> {
  const end = Date.now() + REMOVE_DEADLINE_MS;
  for (;;) {
    try {
      await rm(path, { recursive: true, force: true });
      return;
    } catch (error) {
      if (Date.now() > end) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

export async function tempDir(prefix: string): Promise<TempDir> {
  const path = await mkdtemp(join(tmpdir(), prefix));
  return { path, remove: () => removeWithRetry(path) };
}
