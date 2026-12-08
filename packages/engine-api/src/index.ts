// Types of the engine protocol: requests `{ id, method, params }`, responses
// `{ id, result }` or `{ id, error }`, events `{ event, data }`. All values are
// JSON or structured-clone safe; binary content travels as `Uint8Array` by
// copy. The transport is not part of the protocol.

export interface EngineError {
  code: string;
  message: string;
}

export interface EngineEvent {
  event: string;
  data: unknown;
}

/** Answer of the service's `GET /healthz`. */
export interface HealthAnswer {
  status: "ok" | "error";
  database: "ok" | "unreachable";
}

export interface SystemCheckResult {
  engineVersion: string;
  /** The parsed /healthz answer (also for a 503), or why there was none. */
  service: HealthAnswer | { error: string };
}

/** One entry per method; later phases add their groups here. */
export interface Methods {
  "system.check": {
    params: { serviceUrl: string };
    result: SystemCheckResult;
  };
}

export type Method = keyof Methods;

export interface EngineRequest<M extends Method = Method> {
  id: number;
  method: M;
  params: Methods[M]["params"];
}

export type EngineResponse =
  { id: number; result: unknown } | { id: number; error: EngineError };

/** What an interface holds; the desktop builds it over the message port. */
export interface EngineConnection {
  request<M extends Method>(
    method: M,
    params: Methods[M]["params"],
  ): Promise<Methods[M]["result"]>;
  subscribe(listener: (event: EngineEvent) => void): () => void;
}
