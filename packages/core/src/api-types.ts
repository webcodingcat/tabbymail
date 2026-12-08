// Shapes of the service's HTTP API, shared by the clients and the service.
// Binary values are Base64url strings.

export type Language = "de" | "en";

export interface KdfWire {
  algorithm: "argon2id";
  memoryKiB: number;
  passes: number;
  parallelism: number;
  salt: string;
}

export interface ApiError {
  error: { code: string; message: string };
}

export interface PreloginRequest {
  username: string;
}

export interface PreloginResponse {
  kdf: KdfWire;
}

export interface LoginRequest {
  username: string;
  authKey: string;
  /** 6 digits, when the second factor is on. */
  totp?: string;
  /** Instead of `totp`: the proof of the recovery code (32 bytes). */
  recoveryProof?: string;
}

/** What a session has to do before anything else, in this order. */
export type RequiredStep = "recoveryCode" | "secondFactor";

/** Answer of the login; the session cookie is set beside it. */
export interface SessionResponse {
  csrfToken: string;
}

export interface MeResponse {
  id: string;
  username: string;
  contactAddress: string;
  language: Language;
  isAdmin: boolean;
  csrfToken: string;
  secondFactorOn: boolean;
  /** Empty for a normal session; while not empty every other route is 403 second_factor_setup_required. */
  requiredSteps: RequiredStep[];
}

/** `PUT /me/password` answers 204; ends the account's other web sessions. */
export interface ChangePasswordRequest {
  /** Of the current password. */
  authKey: string;
  totp?: string;
  newKdf: KdfWire;
  newAuthKey: string;
  /** The account key under the new kek. */
  wrappedAccountKey: string;
  offlinePublicKey: string;
}

/** `PUT /me/recovery-code` answers 204; the old code stops working. */
export interface SetRecoveryCodeRequest {
  authKey: string;
  totp?: string;
  wrappedAccountKeyRecovery: string;
  recoveryProof: string;
}

/** `POST /me/totp/start` */
export interface TotpStartResponse {
  /** Base32 (A-Z, 2-7), 32 characters = 160 bits. */
  secret: string;
  /** otpauth://totp/Tabbymail:<user name> (<host>)?secret=…&issuer=Tabbymail&algorithm=SHA1&digits=6&period=30 */
  uri: string;
}

/** `POST /me/totp/confirm` answers 204. */
export interface TotpConfirmRequest {
  code: string;
}

/** `DELETE /me/totp` answers 204. */
export interface TotpDisableRequest {
  authKey: string;
  code: string;
}

/** `POST /me/contact-address` answers 204. */
export interface ChangeContactAddressRequest {
  address: string;
}

/** `POST /contact-address/confirm` (no session) */
export interface ConfirmContactAddressRequest {
  token: string;
}

export interface ConfirmContactAddressResponse {
  address: string;
}

/** `POST /password-reset/request`, always 204. */
export interface PasswordResetRequest {
  username: string;
}

/** `GET /password-reset/:token` */
export interface PasswordResetInfo {
  username: string;
  secondFactorRequired: boolean;
}

/** `POST /password-reset/:token/recovery-key` */
export interface ResetRecoveryKeyRequest {
  recoveryProof: string;
}

export interface ResetRecoveryKeyResponse {
  wrappedAccountKeyRecovery: string;
}

/** `POST /password-reset/:token/complete` answers 204. */
export interface CompleteResetRequest {
  mode: "keep" | "empty";
  /** Mode empty, when the second factor is on. */
  totp?: string;
  /** Mode keep: the proof of the old recovery code. */
  recoveryProof?: string;
  kdf: KdfWire;
  authKey: string;
  wrappedAccountKey: string;
  wrappedAccountKeyRecovery: string;
  newRecoveryProof: string;
  offlinePublicKey: string;
  /** Mode empty: the new sharing pair. */
  sharingPublicKey?: string;
  /** Mode empty. */
  wrappedSharingPrivateKey?: string;
}

/** `PUT /me/language` answers 204. */
export interface SetLanguageRequest {
  language: Language;
}

export interface InvitationInfo {
  username: string;
  /** ISO 8601 */
  expiresAt: string;
}

/** `POST /invitations/:token/accept` answers 204. */
export interface AcceptInvitationRequest {
  kdf: KdfWire;
  authKey: string;
  wrappedAccountKey: string;
  wrappedAccountKeyRecovery: string;
  recoveryProof: string;
  offlinePublicKey: string;
  sharingPublicKey: string;
  wrappedSharingPrivateKey: string;
  language: Language;
}

export type AccountState = "invited" | "active" | "deactivated";

export interface AdminAccount {
  id: string;
  username: string;
  contactAddress: string;
  state: AccountState;
  isAdmin: boolean;
}

export interface AdminAccountsResponse {
  accounts: AdminAccount[];
}

export interface CreateInvitationRequest {
  username: string;
  contactAddress: string;
  language: Language;
}

export interface CreateInvitationResponse {
  link: string;
  mailSent: boolean;
}

/** The keys a device gets; `GET /me/keys` returns the same later. */
export interface AccountKeys {
  kdf: KdfWire;
  wrappedAccountKey: string;
  keyGeneration: number;
  offlinePublicKey: string;
  sharingPublicKey: string;
  wrappedSharingPrivateKey: string;
}

/** `POST /devices`; `deviceKey` is 32 bytes. */
export interface RegisterDeviceRequest {
  username: string;
  authKey: string;
  /** A client kind of sign-in method "password", such as "desktop". */
  kind: string;
  /** 1 to 100 characters. */
  name: string;
  deviceKey: string;
  /** 6 digits, when the second factor is on. */
  totp?: string;
}

/** `accountId` is part of an entry's associated data. */
export interface RegisterDeviceResponse {
  /** UUID */
  deviceId: string;
  /** 32 bytes; the bearer is `<deviceId>.<credential>`. */
  credential: string;
  accountId: string;
  keys: AccountKeys;
}

export type DeviceState = "active" | "locked" | "paused";

/** `GET /device/session` */
export interface DeviceSessionResponse {
  state: "active" | "paused";
  accountId: string;
  deviceKey: string;
  kdf: KdfWire;
  offlinePublicKey: string;
  keyGeneration: number;
  revision: number;
}

/** An entry as a device sends it. */
export interface PushItem {
  /** 8-4-4-4-12 lower-case hex */
  id: string;
  /** `^[a-z][a-z0-9-]{0,31}$` */
  collection: string;
  deleted: boolean;
  keyGeneration: number;
  /** "" exactly when deleted; at most 256 KiB decoded. */
  envelope: string;
}

/** An entry as the service returns it. */
export interface SyncItem extends PushItem {
  revision: number;
}

/** `GET /sync/items?since=<revision>` */
export interface SyncItemsResponse {
  /** Ascending revision. */
  items: SyncItem[];
  /** The account's current revision. */
  revision: number;
}

/** `PUT /sync/items` */
export interface PutSyncItemsRequest {
  items: PushItem[];
}

export interface PutSyncItemsResponse {
  revision: number;
}

/** What `GET /sync/events` delivers, parsed. */
export type SyncEvent =
  { type: "changed"; revision: number } | { type: "state"; state: DeviceState };

/** `GET /me/devices`: devices that are not locked, newest last contact first. */
export interface DeviceInfo {
  id: string;
  name: string;
  kind: string;
  /** ISO 8601 */
  firstSignIn: string;
  /** ISO 8601 */
  lastContact: string;
}

/** `POST /me/devices/:id/lock` answers 204. */
export interface MyDevicesResponse {
  devices: DeviceInfo[];
}
