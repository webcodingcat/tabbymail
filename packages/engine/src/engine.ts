import type {
  EngineEvent,
  EngineRequest,
  EngineResponse,
  HealthAnswer,
  SystemCheckResult,
} from "@tabbymail/engine-api";

/** What differs per program running the engine. */
export interface Platform {
  dataDir: string;
  /** Defaults to `globalThis.fetch`. */
  fetch?: typeof fetch;
}

export interface Engine {
  handle(request: EngineRequest): Promise<EngineResponse>;
  onEvent(listener: (event: EngineEvent) => void): () => void;
}

/** Version of @tabbymail/engine; the unit test keeps it equal to package.json. */
export const ENGINE_VERSION = "0.0.0";

const HEALTH_TIMEOUT_MS = 5000;

export function createEngine(platform: Platform): Engine {
  const fetchFn = platform.fetch ?? globalThis.fetch;
  const listeners = new Set<(event: EngineEvent) => void>();

  async function checkService(serviceUrl: string): Promise<SystemCheckResult> {
    try {
      const url = new URL("/healthz", serviceUrl);
      const response = await fetchFn(url, {
        signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      });
      const body = (await response.json()) as Partial<HealthAnswer>;
      if (
        (response.status === 200 || response.status === 503) &&
        (body.status === "ok" || body.status === "error") &&
        (body.database === "ok" || body.database === "unreachable")
      ) {
        return {
          engineVersion: ENGINE_VERSION,
          service: { status: body.status, database: body.database },
        };
      }
      return {
        engineVersion: ENGINE_VERSION,
        service: { error: `unexpected answer (HTTP ${response.status})` },
      };
    } catch (error) {
      return {
        engineVersion: ENGINE_VERSION,
        service: { error: errorMessage(error) },
      };
    }
  }

  return {
    async handle(request) {
      switch (request.method) {
        case "system.check":
          return {
            id: request.id,
            result: await checkService(request.params.serviceUrl),
          };
        default:
          return {
            id: request.id,
            error: {
              code: "unknown_method",
              message: `unknown method: ${String(request.method)}`,
            },
          };
      }
    },
    onEvent(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "TimeoutError") return "no answer within 5 s";
    const cause = (error as { cause?: unknown }).cause;
    if (cause instanceof Error && cause.message) {
      return `${error.message}: ${cause.message}`;
    }
    return error.message;
  }
  return String(error);
}
