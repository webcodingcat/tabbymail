import {
  RecoveryCodeError,
  WrongSecretError,
  deriveAuthKey,
  prepareAccountSetup,
  preparePasswordChange,
  prepareRecoveryCode,
  prepareResetEmpty,
  prepareResetKeep,
} from "@tabbymail/core";
import type { KdfFailure, KdfRequest, KdfResult } from "./kdf.js";

addEventListener("message", (event: MessageEvent<KdfRequest>) => {
  void run(event.data).then((result) => postMessage(result));
});

async function derive(request: KdfRequest): Promise<KdfResult> {
  switch (request.kind) {
    case "authKey":
      return {
        ok: true,
        authKey: await deriveAuthKey(request.password, request.kdf),
      };
    case "setup":
      return {
        ok: true,
        setup: await prepareAccountSetup(request.password, request.language),
      };
    case "passwordChange":
      return {
        ok: true,
        passwordChange: await preparePasswordChange(
          request.oldPassword,
          request.newPassword,
          request.keys,
        ),
      };
    case "recoveryCode":
      return {
        ok: true,
        recoveryCode: await prepareRecoveryCode(request.password, request.keys),
      };
    case "resetKeep":
      return {
        ok: true,
        reset: await prepareResetKeep(
          request.oldRecoveryCode,
          request.newPassword,
          request.wrappedAccountKeyRecovery,
        ),
      };
    case "resetEmpty":
      return { ok: true, reset: await prepareResetEmpty(request.newPassword) };
  }
}

// Error classes do not survive postMessage; the kind is sent instead.
function failureOf(error: unknown): KdfFailure {
  if (error instanceof WrongSecretError) return "wrongSecret";
  if (error instanceof RecoveryCodeError) return "malformedCode";
  return "other";
}

async function run(request: KdfRequest): Promise<KdfResult> {
  try {
    return await derive(request);
  } catch (error) {
    return {
      ok: false,
      failure: failureOf(error),
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
