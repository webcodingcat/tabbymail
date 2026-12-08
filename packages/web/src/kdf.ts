import {
  RecoveryCodeError,
  WrongSecretError,
  type AcceptInvitationRequest,
  type AccountKeys,
  type ChangePasswordRequest,
  type CompleteResetRequest,
  type DeriveAuthKey,
  type KdfWire,
  type Language,
  type PrepareAccountSetup,
  type SetRecoveryCodeRequest,
} from "@tabbymail/core";

// Key derivation (Argon2id) runs in a worker so the page does not freeze.

/** Messages from the page to the key derivation worker. */
export type KdfRequest =
  | { kind: "authKey"; password: string; kdf: KdfWire }
  | { kind: "setup"; password: string; language: Language }
  | {
      kind: "passwordChange";
      oldPassword: string;
      newPassword: string;
      keys: AccountKeys;
    }
  | { kind: "recoveryCode"; password: string; keys: AccountKeys }
  | {
      kind: "resetKeep";
      oldRecoveryCode: string;
      newPassword: string;
      wrappedAccountKeyRecovery: string;
    }
  | { kind: "resetEmpty"; newPassword: string };

/** A new recovery code and the request that stores it. */
export interface WithRecoveryCode<T> {
  request: T;
  recoveryCode: string;
}

/**
 * Why a derivation failed: `wrongSecret` for a password or recovery code
 * that does not open the key, `malformedCode` for a recovery code that is
 * not 32 valid characters, `other` for anything else.
 */
export type KdfFailure = "wrongSecret" | "malformedCode" | "other";

/** Answers of the worker. */
export type KdfResult =
  | { ok: true; authKey: string }
  | { ok: true; setup: WithRecoveryCode<AcceptInvitationRequest> }
  | { ok: true; passwordChange: Omit<ChangePasswordRequest, "totp"> }
  | {
      ok: true;
      recoveryCode: WithRecoveryCode<Omit<SetRecoveryCodeRequest, "totp">>;
    }
  | { ok: true; reset: WithRecoveryCode<CompleteResetRequest> }
  | { ok: false; failure: KdfFailure; message: string };

/** The error the page sees for a failed derivation. */
function errorOf(failure: KdfFailure, message: string): Error {
  if (failure === "wrongSecret") return new WrongSecretError();
  if (failure === "malformedCode") return new RecoveryCodeError();
  return new Error(message);
}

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
      else reject(errorOf(result.failure, result.message));
    });
    worker.addEventListener("error", (event) => {
      worker.terminate();
      reject(new Error(event.message));
    });
    worker.postMessage(request);
  });
}

function unexpected(): never {
  throw new Error("Unexpected worker answer");
}

/** `ServiceClient.signIn` derivation, in the worker. */
export const deriveAuthKeyInWorker: DeriveAuthKey = async (password, kdf) => {
  const result = await runInWorker({ kind: "authKey", password, kdf });
  return "authKey" in result ? result.authKey : unexpected();
};

/** `ServiceClient.acceptInvitation` preparation, in the worker. */
export const prepareSetupInWorker: PrepareAccountSetup = async (
  password,
  language,
) => {
  const result = await runInWorker({ kind: "setup", password, language });
  return "setup" in result ? result.setup : unexpected();
};

/** `preparePasswordChange` in the worker; WrongSecretError for a wrong old password. */
export async function preparePasswordChangeInWorker(
  oldPassword: string,
  newPassword: string,
  keys: AccountKeys,
): Promise<Omit<ChangePasswordRequest, "totp">> {
  const result = await runInWorker({
    kind: "passwordChange",
    oldPassword,
    newPassword,
    keys,
  });
  return "passwordChange" in result ? result.passwordChange : unexpected();
}

/** `prepareRecoveryCode` in the worker; WrongSecretError for a wrong password. */
export async function prepareRecoveryCodeInWorker(
  password: string,
  keys: AccountKeys,
): Promise<WithRecoveryCode<Omit<SetRecoveryCodeRequest, "totp">>> {
  const result = await runInWorker({ kind: "recoveryCode", password, keys });
  return "recoveryCode" in result ? result.recoveryCode : unexpected();
}

/**
 * `prepareResetKeep` in the worker; WrongSecretError for a recovery code
 * that does not open the key, RecoveryCodeError for a malformed one.
 */
export async function prepareResetKeepInWorker(
  oldRecoveryCode: string,
  newPassword: string,
  wrappedAccountKeyRecovery: string,
): Promise<WithRecoveryCode<CompleteResetRequest>> {
  const result = await runInWorker({
    kind: "resetKeep",
    oldRecoveryCode,
    newPassword,
    wrappedAccountKeyRecovery,
  });
  return "reset" in result ? result.reset : unexpected();
}

/** `prepareResetEmpty` in the worker. */
export async function prepareResetEmptyInWorker(
  newPassword: string,
): Promise<WithRecoveryCode<CompleteResetRequest>> {
  const result = await runInWorker({ kind: "resetEmpty", newPassword });
  return "reset" in result ? result.reset : unexpected();
}
