import { RecoveryCodeError, ServiceError } from "@tabbymail/core";
import { Button, Notice, PasswordField, TextField } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type FormEvent, type ReactElement } from "react";
import { EntryPage } from "../frame.js";
import { deriveAuthKeyInWorker } from "../kdf.js";
import { Link } from "../router.js";
import { useSession } from "../session.js";

type Failure =
  | "wrong"
  | "wrongCode"
  | "recoveryNeeded"
  | "deactivated"
  | "tooManyAttempts"
  | "unreachable"
  | "failed";

/** The second step: the code of the second factor or the recovery code. */
type Step = "password" | "secondFactor" | "recoveryCode";

function failureOf(error: unknown, step: Step): Failure {
  if (error instanceof RecoveryCodeError) return "wrongCode";
  if (!(error instanceof ServiceError)) return "failed";
  switch (error.code) {
    case "invalid_credentials":
      // The password was accepted before the second step was asked for.
      return step === "password" ? "wrong" : "wrongCode";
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

function isSecondFactorRequired(error: unknown): boolean {
  return (
    error instanceof ServiceError && error.code === "second_factor_required"
  );
}

/**
 * Sign-in with user name and password, and the code of the second factor
 * (or the recovery code) in a second step when the service asks for it;
 * the key derivation runs in the worker.
 */
export function LoginPage(): ReactElement {
  const { t } = useI18n("web");
  const { client, notice, refresh, setRecoveryPassword } = useSession();
  const [step, setStep] = useState<Step>("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    setBusy(true);
    setFailure(null);
    const second =
      step === "secondFactor"
        ? { totp: code.trim() }
        : step === "recoveryCode"
          ? { recoveryCode: code }
          : undefined;
    try {
      await client.signIn(
        username.trim(),
        password,
        deriveAuthKeyInWorker,
        second,
      );
      // The new recovery code is wrapped with the same password.
      if (step === "recoveryCode") setRecoveryPassword(password);
      // With the account known, the router leads on to My account (or to
      // the steps a recovery sign-in leaves open).
      await refresh();
    } catch (error) {
      if (step === "password" && isSecondFactorRequired(error)) {
        setStep("secondFactor");
      } else if (isSecondFactorRequired(error)) {
        // An unfinished recovery sign-in: only the recovery code is accepted.
        setStep("recoveryCode");
        setCode("");
        setFailure("recoveryNeeded");
      } else {
        setFailure(failureOf(error, step));
      }
      setBusy(false);
    }
  }

  function switchTo(next: Step): void {
    setStep(next);
    setCode("");
    setFailure(null);
  }

  const messages: Record<Failure, string> = {
    wrong: t("entry.signIn.wrong"),
    wrongCode: t("entry.signIn.wrongCode"),
    recoveryNeeded: t("entry.signIn.recoveryNeeded"),
    deactivated: t("entry.signIn.deactivated"),
    tooManyAttempts: t("entry.signIn.tooManyAttempts"),
    unreachable: t("entry.unreachable"),
    failed: t("entry.failed"),
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };
  const error =
    failure !== null ? <Notice kind="error">{messages[failure]}</Notice> : null;

  if (step !== "password") {
    const recovery = step === "recoveryCode";
    return (
      <EntryPage title={t("entry.signIn.title")}>
        {error}
        <p>
          {recovery
            ? t("entry.signIn.recoveryIntro")
            : t("entry.signIn.secondFactorIntro")}
        </p>
        <form className="page-form" onSubmit={onSubmit}>
          <TextField
            key={step}
            label={
              recovery ? t("entry.recoveryCode") : t("entry.secondFactorCode")
            }
            value={code}
            onChange={setCode}
            isRequired
            isDisabled={busy}
            autoFocus
          />
          <Button variant="primary" type="submit" isPending={busy}>
            {t("entry.signIn.submit")}
          </Button>
        </form>
        <button
          type="button"
          className="web-entry-link"
          disabled={busy}
          onClick={() => {
            switchTo(recovery ? "secondFactor" : "recoveryCode");
          }}
        >
          {recovery
            ? t("entry.signIn.useAuthenticator")
            : t("entry.signIn.useRecovery")}
        </button>
      </EntryPage>
    );
  }

  return (
    <EntryPage title={t("entry.signIn.title")}>
      {notice === "sessionEnded" && failure === null ? (
        <Notice kind="info">{t("entry.signIn.sessionEnded")}</Notice>
      ) : null}
      {error}
      <form className="page-form" onSubmit={onSubmit}>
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
      <Link to="/forgot-password" className="web-entry-link">
        {t("entry.signIn.forgot")}
      </Link>
    </EntryPage>
  );
}
