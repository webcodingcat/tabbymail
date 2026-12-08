import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseSecretKey, type ServiceConfig } from "./config.js";

const SECRET_KEY_FILE = "secret.key";

/**
 * The server secret key: TABBYMAIL_SECRET_KEY if set, otherwise the file
 * `secret.key` in the data folder (Base64, readable only by the owner),
 * created with 32 random bytes at the first start.
 */
export async function loadSecretKey(
  config: ServiceConfig,
): Promise<Uint8Array> {
  if (config.secretKey) return config.secretKey;
  const file = join(config.dataDir, SECRET_KEY_FILE);
  await mkdir(config.dataDir, { recursive: true });
  try {
    await writeFile(file, `${randomBytes(32).toString("base64")}\n`, {
      flag: "wx",
      mode: 0o600,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return parseSecretKey(await readFile(file, "utf8"), file);
}
