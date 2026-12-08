import { recoveryProofOf } from "./account-keys.js";
import type {
  AccountKeys,
  AdminAccount,
  AdminAccountsResponse,
  ChangeContactAddressRequest,
  ChangePasswordRequest,
  CompleteResetRequest,
  ConfirmContactAddressRequest,
  ConfirmContactAddressResponse,
  CreateInvitationRequest,
  CreateInvitationResponse,
  DeviceInfo,
  InvitationInfo,
  KdfWire,
  Language,
  LoginRequest,
  MeResponse,
  MyDevicesResponse,
  PasswordResetInfo,
  PasswordResetRequest,
  PreloginRequest,
  PreloginResponse,
  ResetRecoveryKeyRequest,
  ResetRecoveryKeyResponse,
  SessionResponse,
  SetLanguageRequest,
  SetRecoveryCodeRequest,
  TotpConfirmRequest,
  TotpDisableRequest,
  TotpStartResponse,
} from "./api-types.js";
import { fromBase64url, toBase64url } from "./encoding.js";
import { apiUrl, requestJson, type Method } from "./http.js";
import { deriveMaster, splitMaster } from "./keys.js";
import { prepareAccountSetup } from "./setup.js";

/** Derives the authKey (Base64url) from the password and the account's KDF parameters. */
export type DeriveAuthKey = (password: string, kdf: KdfWire) => Promise<string>;

/** Computes the setup request and the recovery code from the password. */
export type PrepareAccountSetup = typeof prepareAccountSetup;

/** The authKey a sign-in sends, derived on the calling thread. */
export async function deriveAuthKey(
  password: string,
  kdf: KdfWire,
): Promise<string> {
  const { authKey } = splitMaster(
    await deriveMaster(password, { ...kdf, salt: fromBase64url(kdf.salt) }),
  );
  return toBase64url(authKey);
}

/**
 * Calls of the service's HTTP API for the web interface. The password never
 * leaves the client: only the authKey derived from it is sent. The session
 * cookie travels with `credentials: "same-origin"`; the CSRF token from
 * login and `me()` goes along with every changing request.
 */
export class ServiceClient {
  readonly #apiUrl: string;
  readonly #fetch: typeof fetch;
  #csrfToken: string | undefined;

  constructor(options: { baseUrl: string; fetch?: typeof fetch }) {
    this.#apiUrl = apiUrl(options.baseUrl);
    this.#fetch = options.fetch ?? ((input, init) => fetch(input, init));
  }

  /**
   * Signs in; `derive` lets a page run the key derivation elsewhere
   * (in a worker), by default it runs on the calling thread. `second` is
   * the code of the second factor or a recovery code, sent as its proof.
   */
  async signIn(
    username: string,
    password: string,
    derive: DeriveAuthKey = deriveAuthKey,
    second?: { totp: string } | { recoveryCode: string },
  ): Promise<void> {
    const extra: Pick<LoginRequest, "totp" | "recoveryProof"> =
      second === undefined
        ? {}
        : "totp" in second
          ? { totp: second.totp }
          : { recoveryProof: recoveryProofOf(second.recoveryCode) };
    const { kdf } = await this.#request<PreloginResponse>(
      "POST",
      "/auth/prelogin",
      { username } satisfies PreloginRequest,
    );
    const authKey = await derive(password, kdf);
    const session = await this.#request<SessionResponse>(
      "POST",
      "/auth/login",
      { username, authKey, ...extra } satisfies LoginRequest,
    );
    this.#csrfToken = session.csrfToken;
  }

  async signOut(): Promise<void> {
    await this.#request<void>("POST", "/auth/logout");
    this.#csrfToken = undefined;
  }

  async me(): Promise<MeResponse> {
    const me = await this.#request<MeResponse>("GET", "/me");
    this.#csrfToken = me.csrfToken;
    return me;
  }

  async setLanguage(language: Language): Promise<void> {
    await this.#request<void>("PUT", "/me/language", {
      language,
    } satisfies SetLanguageRequest);
  }

  keys(): Promise<AccountKeys> {
    return this.#request<AccountKeys>("GET", "/me/keys");
  }

  changePassword(request: ChangePasswordRequest): Promise<void> {
    return this.#request<void>("PUT", "/me/password", request);
  }

  setRecoveryCode(request: SetRecoveryCodeRequest): Promise<void> {
    return this.#request<void>("PUT", "/me/recovery-code", request);
  }

  startTotp(): Promise<TotpStartResponse> {
    return this.#request<TotpStartResponse>("POST", "/me/totp/start");
  }

  confirmTotp(code: string): Promise<void> {
    return this.#request<void>("POST", "/me/totp/confirm", {
      code,
    } satisfies TotpConfirmRequest);
  }

  disableTotp(request: TotpDisableRequest): Promise<void> {
    return this.#request<void>("DELETE", "/me/totp", request);
  }

  changeContactAddress(address: string): Promise<void> {
    return this.#request<void>("POST", "/me/contact-address", {
      address,
    } satisfies ChangeContactAddressRequest);
  }

  confirmContactAddress(token: string): Promise<ConfirmContactAddressResponse> {
    return this.#request<ConfirmContactAddressResponse>(
      "POST",
      "/contact-address/confirm",
      { token } satisfies ConfirmContactAddressRequest,
    );
  }

  requestPasswordReset(username: string): Promise<void> {
    return this.#request<void>("POST", "/password-reset/request", {
      username,
    } satisfies PasswordResetRequest);
  }

  getPasswordReset(token: string): Promise<PasswordResetInfo> {
    return this.#request<PasswordResetInfo>(
      "GET",
      `/password-reset/${encodeURIComponent(token)}`,
    );
  }

  resetRecoveryKey(
    token: string,
    recoveryProof: string,
  ): Promise<ResetRecoveryKeyResponse> {
    return this.#request<ResetRecoveryKeyResponse>(
      "POST",
      `/password-reset/${encodeURIComponent(token)}/recovery-key`,
      { recoveryProof } satisfies ResetRecoveryKeyRequest,
    );
  }

  completePasswordReset(
    token: string,
    request: CompleteResetRequest,
  ): Promise<void> {
    return this.#request<void>(
      "POST",
      `/password-reset/${encodeURIComponent(token)}/complete`,
      request,
    );
  }

  getInvitation(token: string): Promise<InvitationInfo> {
    return this.#request<InvitationInfo>(
      "GET",
      `/invitations/${encodeURIComponent(token)}`,
    );
  }

  /** Sets up the account; `prepare` lets a page derive the keys in a worker. */
  async acceptInvitation(
    token: string,
    password: string,
    language: Language,
    prepare: PrepareAccountSetup = prepareAccountSetup,
  ): Promise<{ recoveryCode: string }> {
    const setup = await prepare(password, language);
    await this.#request<void>(
      "POST",
      `/invitations/${encodeURIComponent(token)}/accept`,
      setup.request,
    );
    return { recoveryCode: setup.recoveryCode };
  }

  async listDevices(): Promise<DeviceInfo[]> {
    const { devices } = await this.#request<MyDevicesResponse>(
      "GET",
      "/me/devices",
    );
    return devices;
  }

  lockDevice(id: string): Promise<void> {
    return this.#request<void>(
      "POST",
      `/me/devices/${encodeURIComponent(id)}/lock`,
    );
  }

  async listAccounts(): Promise<AdminAccount[]> {
    const { accounts } = await this.#request<AdminAccountsResponse>(
      "GET",
      "/admin/accounts",
    );
    return accounts;
  }

  invite(request: CreateInvitationRequest): Promise<CreateInvitationResponse> {
    return this.#request<CreateInvitationResponse>(
      "POST",
      "/admin/invitations",
      request,
    );
  }

  deactivate(id: string): Promise<void> {
    return this.#accountAction(id, "deactivate");
  }

  reactivate(id: string): Promise<void> {
    return this.#accountAction(id, "activate");
  }

  grantAdmin(id: string): Promise<void> {
    return this.#accountAction(id, "grant-admin");
  }

  revokeAdmin(id: string): Promise<void> {
    return this.#accountAction(id, "revoke-admin");
  }

  deleteAccount(id: string): Promise<void> {
    return this.#request<void>(
      "DELETE",
      `/admin/accounts/${encodeURIComponent(id)}`,
    );
  }

  #accountAction(id: string, action: string): Promise<void> {
    return this.#request<void>(
      "POST",
      `/admin/accounts/${encodeURIComponent(id)}/${action}`,
    );
  }

  #request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (method !== "GET" && this.#csrfToken !== undefined) {
      headers["x-csrf-token"] = this.#csrfToken;
    }
    return requestJson<T>(this.#fetch, `${this.#apiUrl}${path}`, {
      method,
      headers,
      body,
      credentials: "same-origin",
    });
  }
}
