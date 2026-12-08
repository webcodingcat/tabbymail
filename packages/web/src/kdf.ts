import type {
  AcceptInvitationRequest,
  DeriveAuthKey,
  KdfWire,
  Language,
  PrepareAccountSetup,
} from "@tabbymail/core";

// Key derivation (Argon2id) runs in a worker so the page does not freeze.

/** Messages from the page to the key derivation worker. */
export type KdfRequest =
  | { kind: "authKey"; password: string; kdf: KdfWire }
  | { kind: "setup"; password: string; language: Language };

/** Answers of the worker. */
export type KdfResult =
  | { ok: true; authKey: string }
  | {
      ok: true;
      setup: { request: AcceptInvitationRequest; recoveryCode: string };
    }
  | { ok: false; message: string };

/** Runs one derivation in a fresh worker and ends the worker afterwards. */
function runInWorker(request: KdfRequest): Promise<KdfResult & { ok: true }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./kdf.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.addEventListener("message", (event: MessageEvent<KdfResult>) => {
      worker.terminate();
      const result = event.data;
      if (result.ok) resolve(result);
      else reject(new Error(result.message));
    });
    worker.addEventListener("error", (event) => {
      worker.terminate();
      reject(new Error(event.message));
    });
    worker.postMessage(request);
  });
}

/** `ServiceClient.signIn` derivation, in the worker. */
export const deriveAuthKeyInWorker: DeriveAuthKey = async (password, kdf) => {
  const result = await runInWorker({ kind: "authKey", password, kdf });
  if (!("authKey" in result)) throw new Error("Unexpected worker answer");
  return result.authKey;
};

/** `ServiceClient.acceptInvitation` preparation, in the worker. */
export const prepareSetupInWorker: PrepareAccountSetup = async (
  password,
  language,
) => {
  const result = await runInWorker({ kind: "setup", password, language });
  if (!("setup" in result)) throw new Error("Unexpected worker answer");
  return result.setup;
};
