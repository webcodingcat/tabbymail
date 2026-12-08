// What a client computes for a password change, a new recovery code and the
// two kinds of password reset. All derive with Argon2id.
import type {
  AccountKeys,
  ChangePasswordRequest,
  CompleteResetRequest,
  KdfWire,
  SetRecoveryCodeRequest,
} from "./api-types.js";
import { fromBase64url, toBase64url } from "./encoding.js";
import {
  DEFAULT_KDF,
  createAccountKeys,
  createSalt,
  deriveMaster,
  offlinePublicKey,
  splitMaster,
  unwrapKey,
  wrapKey,
} from "./keys.js";
import { recoveryCode } from "./recovery.js";

/** Unwrapping with a password or recovery code failed. */
export class WrongSecretError extends Error {
  constructor() {
    super("The password or recovery code is wrong");
    this.name = "WrongSecretError";
  }
}

function unwrapWith(wrapped: string, kek: Uint8Array): Uint8Array {
  try {
    return unwrapKey(fromBase64url(wrapped), kek);
  } catch {
    throw new WrongSecretError();
  }
}

async function masterOf(password: string, kdf: KdfWire) {
  return splitMaster(
    await deriveMaster(password, { ...kdf, salt: fromBase64url(kdf.salt) }),
  );
}

/** New KDF parameters, authKey, wrapped account key and offline key for a password. */
async function passwordKeys(
  password: string,
  accountKey: Uint8Array,
): Promise<{
  kdf: KdfWire;
  authKey: string;
  wrappedAccountKey: string;
  offlinePublicKey: string;
}> {
  const kdf: KdfWire = { ...DEFAULT_KDF, salt: toBase64url(createSalt()) };
  const { authKey, kek, offlineSeed } = await masterOf(password, kdf);
  return {
    kdf,
    authKey: toBase64url(authKey),
    wrappedAccountKey: toBase64url(wrapKey(accountKey, kek)),
    offlinePublicKey: toBase64url(offlinePublicKey(offlineSeed)),
  };
}

/** A new recovery code wrapping the account key. */
function newRecovery(accountKey: Uint8Array): {
  recoveryCode: string;
  wrappedAccountKeyRecovery: string;
  recoveryProof: string;
} {
  const code = recoveryCode.generate();
  const { recoveryKek, recoveryProof } = recoveryCode.derive(
    recoveryCode.parse(code),
  );
  return {
    recoveryCode: code,
    wrappedAccountKeyRecovery: toBase64url(wrapKey(accountKey, recoveryKek)),
    recoveryProof: toBase64url(recoveryProof),
  };
}

/** Proof of a typed recovery code; throws RecoveryCodeError for a malformed code. */
export function recoveryProofOf(code: string): string {
  return toBase64url(
    recoveryCode.derive(recoveryCode.parse(code)).recoveryProof,
  );
}

/** Old password unwraps `keys.wrappedAccountKey` (WrongSecretError if not); re-wraps under the new password. */
export async function preparePasswordChange(
  oldPassword: string,
  newPassword: string,
  keys: AccountKeys,
): Promise<Omit<ChangePasswordRequest, "totp">> {
  const old = await masterOf(oldPassword, keys.kdf);
  const accountKey = unwrapWith(keys.wrappedAccountKey, old.kek);
  const next = await passwordKeys(newPassword, accountKey);
  return {
    authKey: toBase64url(old.authKey),
    newKdf: next.kdf,
    newAuthKey: next.authKey,
    wrappedAccountKey: next.wrappedAccountKey,
    offlinePublicKey: next.offlinePublicKey,
  };
}

/** A new recovery code wrapping the account key the password opens. */
export async function prepareRecoveryCode(
  password: string,
  keys: AccountKeys,
): Promise<{
  request: Omit<SetRecoveryCodeRequest, "totp">;
  recoveryCode: string;
}> {
  const { authKey, kek } = await masterOf(password, keys.kdf);
  const recovery = newRecovery(unwrapWith(keys.wrappedAccountKey, kek));
  return {
    request: {
      authKey: toBase64url(authKey),
      wrappedAccountKeyRecovery: recovery.wrappedAccountKeyRecovery,
      recoveryProof: recovery.recoveryProof,
    },
    recoveryCode: recovery.recoveryCode,
  };
}

/** Reset keeping the data: the old code unwraps `wrappedAccountKeyRecovery`. */
export async function prepareResetKeep(
  oldRecoveryCode: string,
  newPassword: string,
  wrappedAccountKeyRecovery: string,
): Promise<{ request: CompleteResetRequest; recoveryCode: string }> {
  const old = recoveryCode.derive(recoveryCode.parse(oldRecoveryCode));
  const accountKey = unwrapWith(wrappedAccountKeyRecovery, old.recoveryKek);
  const password = await passwordKeys(newPassword, accountKey);
  const recovery = newRecovery(accountKey);
  return {
    request: {
      mode: "keep",
      recoveryProof: toBase64url(old.recoveryProof),
      ...password,
      wrappedAccountKeyRecovery: recovery.wrappedAccountKeyRecovery,
      newRecoveryProof: recovery.recoveryProof,
    },
    recoveryCode: recovery.recoveryCode,
  };
}

/** Reset starting empty: a new account key and sharing pair. */
export async function prepareResetEmpty(
  newPassword: string,
): Promise<{ request: CompleteResetRequest; recoveryCode: string }> {
  const keys = createAccountKeys();
  const password = await passwordKeys(newPassword, keys.accountKey);
  const recovery = newRecovery(keys.accountKey);
  return {
    request: {
      mode: "empty",
      ...password,
      wrappedAccountKeyRecovery: recovery.wrappedAccountKeyRecovery,
      newRecoveryProof: recovery.recoveryProof,
      sharingPublicKey: toBase64url(keys.sharingPublicKey),
      wrappedSharingPrivateKey: toBase64url(
        wrapKey(keys.sharingPrivateKey, keys.accountKey),
      ),
    },
    recoveryCode: recovery.recoveryCode,
  };
}
