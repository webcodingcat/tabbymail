import { ServiceError } from "@tabbymail/core";
import { Button, Notice, PasswordField, TextField } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type FormEvent, type ReactElement } from "react";
import { EntryPage } from "../frame.js";
import { deriveAuthKeyInWorker } from "../kdf.js";
import { useSession } from "../session.js";

type Failure =
  "wrong" | "deactivated" | "tooManyAttempts" | "unreachable" | "failed";

function failureOf(error: unknown): Failure {
  if (!(error instanceof ServiceError)) return "failed";
  switch (error.code) {
    case "invalid_credentials":
      return "wrong";
    case "account_deactivated":
      return "deactivated";
    case "too_many_attempts":
      return "tooManyAttempts";
    case "network_error":
      return "unreachable";
    default:
      return "failed";
  }
}

/** Sign-in with user name and password; the key derivation runs in the worker. */
export function LoginPage(): ReactElement {
  const { t } = useI18n("web");
  const { client, notice, refresh } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    setBusy(true);
    setFailure(null);
    try {
      await client.signIn(username.trim(), password, deriveAuthKeyInWorker);
      // With the account known, the router leads on to My account.
      await refresh();
    } catch (error) {
      setFailure(failureOf(error));
      setBusy(false);
    }
  }

  const messages: Record<Failure, string> = {
    wrong: t("entry.signIn.wrong"),
    deactivated: t("entry.signIn.deactivated"),
    tooManyAttempts: t("entry.signIn.tooManyAttempts"),
    unreachable: t("entry.unreachable"),
    failed: t("entry.failed"),
  };

  return (
    <EntryPage title={t("entry.signIn.title")}>
      {notice === "sessionEnded" && failure === null ? (
        <Notice kind="info">{t("entry.signIn.sessionEnded")}</Notice>
      ) : null}
      {failure !== null ? (
        <Notice kind="error">{messages[failure]}</Notice>
      ) : null}
      <form
        className="page-form"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label={t("entry.userName")}
          value={username}
          onChange={setUsername}
          isRequired
          isDisabled={busy}
          autoFocus
        />
        <PasswordField
          label={t("entry.password")}
          value={password}
          onChange={setPassword}
          isRequired
          isDisabled={busy}
        />
        <Button variant="primary" type="submit" isPending={busy}>
          {t("entry.signIn.submit")}
        </Button>
      </form>
    </EntryPage>
  );
}
