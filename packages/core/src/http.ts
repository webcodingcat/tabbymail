import type { ApiError } from "./api-types.js";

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

export type Method = "GET" | "POST" | "PUT" | "DELETE";

/** `<baseUrl>/api/v1` without a trailing slash in the base URL. */
export function apiUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/api/v1`;
}

export function networkError(): ServiceError {
  return new ServiceError(0, "network_error", "The service is unreachable");
}

/**
 * Sends one JSON request and maps every failure to a ServiceError:
 * a failed connection to `network_error`, an error answer to its code.
 */
export async function requestJson<T>(
  fetchFn: typeof fetch,
  url: string,
  init: {
    method: Method;
    headers: Record<string, string>;
    body?: unknown;
    credentials?: RequestCredentials;
  },
): Promise<T> {
  const headers = { ...init.headers };
  if (init.body !== undefined) headers["content-type"] = "application/json";
  let response: Response;
  try {
    response = await fetchFn(url, {
      method: init.method,
      headers,
      ...(init.credentials === undefined
        ? {}
        : { credentials: init.credentials }),
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
  } catch {
    throw networkError();
  }
  if (!response.ok) throw await toServiceError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function toServiceError(
  response: Response,
): Promise<ServiceError> {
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
