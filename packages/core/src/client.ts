import type {
  AdminAccount,
  AdminAccountsResponse,
  ApiError,
  CreateInvitationRequest,
  CreateInvitationResponse,
  InvitationInfo,
  KdfWire,
  Language,
  LoginRequest,
  MeResponse,
  PreloginRequest,
  PreloginResponse,
  SessionResponse,
  SetLanguageRequest,
} from "./api-types.js";
import { fromBase64url, toBase64url } from "./encoding.js";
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

/** An error answer of the service, or a failed connection (status 0). */
export class ServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.code = code;
  }
}

type Method = "GET" | "POST" | "PUT" | "DELETE";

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
    this.#apiUrl = `${options.baseUrl.replace(/\/+$/, "")}/api/v1`;
    this.#fetch = options.fetch ?? ((input, init) => fetch(input, init));
  }

  /**
   * Signs in; `derive` lets a page run the key derivation elsewhere
   * (in a worker), by default it runs on the calling thread.
   */
  async signIn(
    username: string,
    password: string,
    derive: DeriveAuthKey = deriveAuthKey,
  ): Promise<void> {
    const { kdf } = await this.#request<PreloginResponse>(
      "POST",
      "/auth/prelogin",
      { username } satisfies PreloginRequest,
    );
    const authKey = await derive(password, kdf);
    const session = await this.#request<SessionResponse>(
      "POST",
      "/auth/login",
      { username, authKey } satisfies LoginRequest,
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

  async #request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (method !== "GET" && this.#csrfToken !== undefined) {
      headers["x-csrf-token"] = this.#csrfToken;
    }
    let response: Response;
    try {
      response = await this.#fetch(`${this.#apiUrl}${path}`, {
        method,
        headers,
        credentials: "same-origin",
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ServiceError(0, "network_error", "The service is unreachable");
    }
    if (!response.ok) throw await toServiceError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }
}

async function toServiceError(response: Response): Promise<ServiceError> {
  try {
    const { error } = (await response.json()) as ApiError;
    if (typeof error.code === "string") {
      return new ServiceError(response.status, error.code, error.message);
    }
  } catch {
    // Not the error format of the service (a proxy page, for example).
  }
  return new ServiceError(
    response.status,
    "unexpected_response",
    `The service answered with status ${response.status}`,
  );
}
