import { WrongSecretError } from "@tabbymail/core";
import { Button, Notice, PasswordField, TextField } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type FormEvent, type ReactElement } from "react";
import { preparePasswordChangeInWorker } from "../kdf.js";
import { useSession } from "../session.js";
import {
  AccountSection,
  MIN_PASSWORD_LENGTH,
  cleanCode,
  codeOf,
  failureText,
} from "./account-parts.js";

/**
 * Password change: the current password opens the account key in the
 * worker, which wraps it under the new one, so synced data stays
 * readable. The service ends the account's other web sessions.
 */
export function PasswordSection(): ReactElement {
  const { t } = useI18n("web");
  const { client, me, handleError } = useSession();
  const factorOn = me?.secondFactorOn === true;
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [code, setCode] = useState("");
  const [currentError, setCurrentError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [repeatError, setRepeatError] = useState<string>();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  // Any change clears the field errors; an invalid field would otherwise
  // keep the browser from submitting the form.
  function edited(): void {
    setCurrentError(undefined);
    setPasswordError(undefined);
    setRepeatError(undefined);
    setDone(false);
  }

  async function submit(): Promise<void> {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(t("entry.passwordTooShort"));
      return;
    }
    if (password !== repeat) {
      setRepeatError(t("entry.passwordsDiffer"));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const keys = await client.keys();
      const request = await preparePasswordChangeInWorker(
        current,
        password,
        keys,
      );
      await client.changePassword(
        factorOn ? { ...request, totp: cleanCode(code) } : request,
      );
      setCurrent("");
      setPassword("");
      setRepeat("");
      setCode("");
      setDone(true);
    } catch (failure) {
      if (handleError(failure)) return;
      if (failure instanceof WrongSecretError) {
        setCurrentError(t("account.password.wrong"));
      } else if (codeOf(failure) === "invalid_credentials") {
        setCurrentError(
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
    <AccountSection title={t("account.password.title")}>
      {done ? (
        <Notice kind="success">{t("account.password.changed")}</Notice>
      ) : null}
      {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
      <form
        className="web-account-form"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void submit();
        }}
      >
        <PasswordField
          label={t("account.password.current")}
          value={current}
          onChange={(value) => {
            setCurrent(value);
            edited();
          }}
          {...(currentError !== undefined
            ? { errorMessage: currentError }
            : {})}
          isRequired
          isDisabled={busy}
        />
        <PasswordField
          label={t("account.password.new")}
          value={password}
          onChange={(value) => {
            setPassword(value);
            edited();
          }}
          {...(passwordError !== undefined
            ? { errorMessage: passwordError }
            : {})}
          isRequired
          isDisabled={busy}
        />
        <PasswordField
          label={t("account.password.repeat")}
          value={repeat}
          onChange={(value) => {
            setRepeat(value);
            edited();
          }}
          {...(repeatError !== undefined ? { errorMessage: repeatError } : {})}
          isRequired
          isDisabled={busy}
        />
        {factorOn ? (
          <TextField
            label={t("account.password.code")}
            value={code}
            onChange={(value) => {
              setCode(value);
              edited();
            }}
            isRequired
            isDisabled={busy}
          />
        ) : null}
        <p className="web-account-muted">{t("account.password.note")}</p>
        <Button variant="primary" type="submit" isPending={busy}>
          {t("account.password.save")}
        </Button>
      </form>
    </AccountSection>
  );
}
