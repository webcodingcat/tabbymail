import type { AcceptInvitationRequest, Language } from "./api-types.js";
import { toBase64url } from "./encoding.js";
import {
  DEFAULT_KDF,
  createAccountKeys,
  createSalt,
  deriveMaster,
  offlinePublicKey,
  splitMaster,
  wrapKey,
} from "./keys.js";
import { recoveryCode } from "./recovery.js";

/** Everything a client computes to accept an invitation. */
export async function prepareAccountSetup(
  password: string,
  language: Language,
): Promise<{ request: AcceptInvitationRequest; recoveryCode: string }> {
  const kdf = { ...DEFAULT_KDF, salt: createSalt() };
  const { authKey, kek, offlineSeed } = splitMaster(
    await deriveMaster(password, kdf),
  );
  const keys = createAccountKeys();
  const code = recoveryCode.generate();
  const { recoveryKek, recoveryProof } = recoveryCode.derive(
    recoveryCode.parse(code),
  );
  return {
    request: {
      kdf: { ...DEFAULT_KDF, salt: toBase64url(kdf.salt) },
      authKey: toBase64url(authKey),
      wrappedAccountKey: toBase64url(wrapKey(keys.accountKey, kek)),
      wrappedAccountKeyRecovery: toBase64url(
        wrapKey(keys.accountKey, recoveryKek),
      ),
      recoveryProof: toBase64url(recoveryProof),
      offlinePublicKey: toBase64url(offlinePublicKey(offlineSeed)),
      sharingPublicKey: toBase64url(keys.sharingPublicKey),
      wrappedSharingPrivateKey: toBase64url(
        wrapKey(keys.sharingPrivateKey, keys.accountKey),
      ),
      language,
    },
    recoveryCode: code,
  };
}
