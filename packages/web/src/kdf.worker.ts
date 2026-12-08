import { deriveAuthKey, prepareAccountSetup } from "@tabbymail/core";
import type { KdfRequest, KdfResult } from "./kdf.js";

addEventListener("message", (event: MessageEvent<KdfRequest>) => {
  void run(event.data).then((result) => postMessage(result));
});

async function run(request: KdfRequest): Promise<KdfResult> {
  try {
    if (request.kind === "authKey") {
      return {
        ok: true,
        authKey: await deriveAuthKey(request.password, request.kdf),
      };
    }
    return {
      ok: true,
      setup: await prepareAccountSetup(request.password, request.language),
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
