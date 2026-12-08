import "@tabbymail/ui/styles.css";
import "./page.css";
import { Button, LanguageSelect, PasswordField } from "@tabbymail/ui/blocks";
import { I18nRoot, useI18n } from "@tabbymail/ui/i18n";
import { StrictMode, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import type { KdfRequest, KdfResult } from "./kdf.js";
import { createWebTranslator } from "./language.js";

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
  const { t } = useI18n("web");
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
    <main className="page">
      <h1>{t("page.title")}</h1>
      <form className="page-form" onSubmit={(event) => void onSubmit(event)}>
        <PasswordField
          label={t("page.password")}
          value={password}
          onChange={setPassword}
        />
        <Button variant="primary" type="submit" isPending={running}>
          {t("page.deriveKeys")}
        </Button>
      </form>
      <p className="page-status" role="status">
        {running
          ? t("page.deriving")
          : result === null
            ? ""
            : result.ok
              ? t("page.derived", {
                  milliseconds: result.milliseconds,
                  prefix: result.authKeyPrefix,
                })
              : t("page.failed", { message: result.message })}
      </p>
      <LanguageSelect />
    </main>
  );
}

const translator = createWebTranslator(navigator.language, localStorage);

const root = document.getElementById("root");
if (root === null) throw new Error("Element #root is missing");
createRoot(root).render(
  <StrictMode>
    <I18nRoot translator={translator}>
      <KeyDerivationPage />
    </I18nRoot>
  </StrictMode>,
);
