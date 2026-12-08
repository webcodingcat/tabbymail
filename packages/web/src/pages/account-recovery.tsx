import { WrongSecretError } from "@tabbymail/core";
import {
  Button,
  Notice,
  PasswordField,
  RecoveryCodeDisplay,
  TextField,
} from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type FormEvent, type ReactElement } from "react";
import { prepareRecoveryCodeInWorker } from "../kdf.js";
import { useSession } from "../session.js";
import {
  AccountSection,
  cleanCode,
  codeOf,
  failureText,
} from "./account-parts.js";

/**
 * A new recovery code: the password opens the account key in the worker,
 * which wraps it under a new code. The code is shown once, with copy and
 * print; the old one stops working.
 */
export function RecoverySection(): ReactElement {
  const { t } = useI18n("web");
  const { client, me, handleError } = useSession();
  const factorOn = me?.secondFactorOn === true;
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [passwordError, setPasswordError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  async function submit(): Promise<void> {
    setBusy(true);
    setError(undefined);
    try {
      const keys = await client.keys();
      const { request, recoveryCode } = await prepareRecoveryCodeInWorker(
        password,
        keys,
      );
      await client.setRecoveryCode(
        factorOn ? { ...request, totp: cleanCode(code) } : request,
      );
      setPassword("");
      setCode("");
      setCreated(recoveryCode);
    } catch (failure) {
      if (handleError(failure)) return;
      if (failure instanceof WrongSecretError) {
        setPasswordError(t("account.password.wrong"));
      } else if (codeOf(failure) === "invalid_credentials") {
        setPasswordError(
          factorOn
            ? t("account.password.wrongOrCode")
            : t("account.password.wrong"),
        );
      } else {
        setError(failureText(t, failure));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountSection title={t("account.recovery.title")}>
      {created !== null ? (
        <div className="web-account-form">
          <Notice kind="success">{t("account.recovery.created")}</Notice>
          <RecoveryCodeDisplay code={created} />
        </div>
      ) : (
        <form
          className="web-account-form"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void submit();
          }}
        >
          <p className="web-account-muted">{t("account.recovery.text")}</p>
          {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
          <PasswordField
            label={t("account.password.current")}
            value={password}
            onChange={(value) => {
              setPassword(value);
              setPasswordError(undefined);
            }}
            {...(passwordError !== undefined
              ? { errorMessage: passwordError }
              : {})}
            isRequired
            isDisabled={busy}
          />
          {factorOn ? (
            <TextField
              label={t("account.factor.code")}
              value={code}
              onChange={(value) => {
                setCode(value);
                setPasswordError(undefined);
              }}
              isRequired
              isDisabled={busy}
            />
          ) : null}
          <Button type="submit" isPending={busy}>
            {t("account.recovery.create")}
          </Button>
        </form>
      )}
    </AccountSection>
  );
}
