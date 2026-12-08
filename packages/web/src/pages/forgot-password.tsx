import { Button, Notice, TextField } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type FormEvent, type ReactElement } from "react";
import { EntryPage } from "../frame.js";
import { useSession } from "../session.js";
import { failureText } from "./account-parts.js";

/**
 * Asks for a reset link by user name. The answer is the same whether the
 * account exists or not.
 */
export function ForgotPasswordPage(): ReactElement {
  const { t } = useI18n("web");
  const { client } = useSession();
  const [username, setUsername] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    setBusy(true);
    setError(undefined);
    try {
      await client.requestPasswordReset(username.trim());
      setSent(true);
    } catch (failure) {
      setError(failureText(t, failure));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <EntryPage title={t("entry.forgot.title")}>
        <Notice kind="success" title={t("entry.forgot.sentTitle")}>
          {t("entry.forgot.sentText")}
        </Notice>
      </EntryPage>
    );
  }

  return (
    <EntryPage title={t("entry.forgot.title")}>
      <p>{t("entry.forgot.requestIntro")}</p>
      {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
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
        <Button variant="primary" type="submit" isPending={busy}>
          {t("entry.forgot.send")}
        </Button>
      </form>
    </EntryPage>
  );
}
