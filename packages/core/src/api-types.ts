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
}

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
