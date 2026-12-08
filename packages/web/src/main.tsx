import { StrictMode, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import type { KdfRequest, KdfResult } from "./kdf.js";

// Placeholder page: derives the keys of a password in a worker, so the page
// stays usable while Argon2id runs.
function deriveInWorker(password: string): Promise<KdfResult> {
  const worker = new Worker(new URL("./kdf.worker.ts", import.meta.url), {
    type: "module",
  });
  return new Promise<KdfResult>((resolve) => {
    worker.addEventListener("message", (event: MessageEvent<KdfResult>) => {
      resolve(event.data);
      worker.terminate();
    });
    worker.addEventListener("error", (event) => {
      resolve({ ok: false, message: event.message || "Worker failed" });
      worker.terminate();
    });
    const request: KdfRequest = { password };
    worker.postMessage(request);
  });
}

function KeyDerivationPage() {
  const [password, setPassword] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<KdfResult | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRunning(true);
    setResult(null);
    setResult(await deriveInWorker(password));
    setRunning(false);
  }

  return (
    <main>
      <h1>Tabbymail</h1>
      <form onSubmit={(event) => void onSubmit(event)}>
        <label>
          Password{" "}
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>{" "}
        <button type="submit" disabled={running}>
          Derive keys
        </button>
      </form>
      <p role="status">
        {running
          ? "Deriving keys..."
          : result === null
            ? ""
            : result.ok
              ? `Derived in ${result.milliseconds} ms, authentication key starts with ${result.authKeyPrefix}`
              : `Derivation failed: ${result.message}`}
      </p>
    </main>
  );
}

const root = document.getElementById("root");
if (root === null) throw new Error("Element #root is missing");
createRoot(root).render(
  <StrictMode>
    <KeyDerivationPage />
  </StrictMode>,
);
