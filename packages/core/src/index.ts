export {
  DEFAULT_KDF,
  createAccountKeys,
  createSalt,
  deriveMaster,
  offlinePublicKey,
  splitMaster,
  unwrapKey,
  wrapKey,
  type KdfParams,
} from "./keys.js";
export { RecoveryCodeError, recoveryCode } from "./recovery.js";
export type * from "./api-types.js";
export {
  ServiceClient,
  ServiceError,
  deriveAuthKey,
  type DeriveAuthKey,
  type PrepareAccountSetup,
} from "./client.js";
export { fromBase64url, toBase64url } from "./encoding.js";
export { prepareAccountSetup } from "./setup.js";
