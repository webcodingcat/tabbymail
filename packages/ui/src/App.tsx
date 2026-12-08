import type {
  EngineConnection,
  SystemCheckResult,
} from "@tabbymail/engine-api";
import { useState, type FormEvent, type ReactElement } from "react";
import { Button, LanguageSelect, TextField } from "./blocks/index.js";
import {
  createTranslator,
  I18nRoot,
  useI18n,
  type Translator,
} from "./i18n/index.js";

export interface AppProps {
  engine: EngineConnection;
}

type CheckOutcome =
  | { kind: "result"; result: SystemCheckResult }
  | { kind: "error"; message: string };

/** Placeholder window: checks the engine and a service address. */
export function App({ engine }: AppProps): ReactElement {
  const [translator] = useState<Translator>(() =>
    createTranslator({
      navigatorLanguage: navigator.language,
      storage: localStorage,
    }),
  );
  return (
    <I18nRoot translator={translator}>
      <Window engine={engine} />
    </I18nRoot>
  );
}

function Window({ engine }: AppProps): ReactElement {
  const { t } = useI18n("app");
  const [serviceUrl, setServiceUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<CheckOutcome | null>(null);

  async function check(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await engine.request("system.check", { serviceUrl });
      setOutcome({ kind: "result", result });
    } catch (error) {
      setOutcome({
        kind: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(false);
    }
  }

  let lines: string[] = [];
  if (outcome?.kind === "error") {
    lines = [t("window.error", { message: outcome.message })];
  } else if (outcome) {
    const { result } = outcome;
    lines = [
      t("window.engine", { version: result.engineVersion }),
      "error" in result.service
        ? t("window.serviceError", { error: result.service.error })
        : t("window.service", {
            status: result.service.status,
            database: result.service.database,
          }),
    ];
  }

  return (
    <div className="tm-window">
      <header className="tm-window-header">
        <h1>{t("window.title")}</h1>
        <LanguageSelect />
      </header>
      <main className="tm-window-main">
        <form className="tm-window-form" onSubmit={(e) => void check(e)}>
          <TextField
            label={t("window.serviceAddress")}
            type="url"
            value={serviceUrl}
            onChange={setServiceUrl}
          />
          <Button variant="primary" type="submit" isPending={busy}>
            {t("window.check")}
          </Button>
        </form>
        <div role="status" className="tm-window-status">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </main>
    </div>
  );
}
