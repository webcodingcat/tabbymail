import type {
  EngineConnection,
  SystemCheckResult,
} from "@tabbymail/engine-api";
import { useId, useState, type FormEvent } from "react";

export interface AppProps {
  engine: EngineConnection;
}

/** Unstyled placeholder window: checks the engine and a service address. */
export function App({ engine }: AppProps) {
  const fieldId = useId();
  const [serviceUrl, setServiceUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[]>([]);

  async function check(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await engine.request("system.check", { serviceUrl });
      setLines(describe(result));
    } catch (error) {
      setLines([
        `Error: ${error instanceof Error ? error.message : String(error)}`,
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Tabbymail</h1>
      <form onSubmit={check}>
        <label htmlFor={fieldId}>Service address</label>
        <input
          id={fieldId}
          type="url"
          value={serviceUrl}
          onChange={(event) => setServiceUrl(event.target.value)}
        />
        <button type="submit" disabled={busy}>
          Check
        </button>
      </form>
      <div role="status">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </main>
  );
}

function describe(result: SystemCheckResult): string[] {
  const service =
    "error" in result.service
      ? `Service: ${result.service.error}`
      : `Service: ${result.service.status}, database: ${result.service.database}`;
  return [`Engine ${result.engineVersion}`, service];
}
