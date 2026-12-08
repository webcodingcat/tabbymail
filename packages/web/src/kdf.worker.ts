import {
  DEFAULT_KDF,
  createSalt,
  deriveMaster,
  splitMaster,
} from "@tabbymail/core";
import type { KdfRequest, KdfResult } from "./kdf.js";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

addEventListener("message", (event: MessageEvent<KdfRequest>) => {
  void derive(event.data.password).then((result) => postMessage(result));
});

async function derive(password: string): Promise<KdfResult> {
  try {
    const start = performance.now();
    const master = await deriveMaster(password, {
      ...DEFAULT_KDF,
      salt: createSalt(),
    });
    const { authKey } = splitMaster(master);
    const milliseconds = Math.round(performance.now() - start);
    return {
      ok: true,
      milliseconds,
      authKeyPrefix: toHex(authKey.slice(0, 8)),
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
