import {
  RecoveryCodeError,
  ServiceError,
  WrongSecretError,
  recoveryProofOf,
  type PasswordResetInfo,
} from "@tabbymail/core";
import {
  BusyIndicator,
  Button,
  ConfirmDialog,
  Notice,
  PasswordField,
  RecoveryCodeDisplay,
  TextField,
} from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import { EntryPage } from "../frame.js";
import { prepareResetEmptyInWorker, prepareResetKeepInWorker } from "../kdf.js";
import { Link, useRouter } from "../router.js";
import { useSession } from "../session.js";
import {
  MIN_PASSWORD_LENGTH,
  cleanCode,
  codeOf,
  failureText,
  type T,
} from "./account-parts.js";

type State =
  | { name: "checking" }
  | { name: "expired" }
  | { name: "failed"; error: unknown }
  | { name: "withCode"; info: PasswordResetInfo }
  | { name: "withoutCode"; info: PasswordResetInfo }
  | { name: "done"; code: string };

/** How a reset step failed: the link ended, a code was wrong, or a general message. */
type Failure = "expired" | "wrongCode" | { text: string };

function failureOf(t: T, error: unknown): Failure {
  if (error instanceof RecoveryCodeError || error instanceof WrongSecretError) {
    return "wrongCode";
  }
  if (error instanceof ServiceError) {
    // A wrong code answers without saying which part was wrong; the code
    // is the only secret a reset step sends.
    if (error.code === "invalid_credentials") return "wrongCode";
    if (error.code === "invalid_reset_link") return "expired";
  }
  return { text: failureText(t, error) };
}

/** Password reset from the mailed link in the route. */
export function ResetPage(): ReactElement {
  const { t } = useI18n("web");
  const { route } = useRouter();
  const { client } = useSession();
  const token = route.name === "reset" ? route.token : "";
  const [state, setState] = useState<State>({ name: "checking" });

  useEffect(() => {
    let active = true;
    client.getPasswordReset(token).then(
      (info) => {
        if (active) setState({ name: "withCode", info });
      },
      (error: unknown) => {
        if (!active) return;
        setState(
          codeOf(error) === "invalid_reset_link"
            ? { name: "expired" }
            : { name: "failed", error },
        );
      },
    );
    return () => {
      active = false;
    };
  }, [client, token]);

  const done = (code: string) => setState({ name: "done", code });
  const expired = () => setState({ name: "expired" });

  switch (state.name) {
    case "checking":
      return (
        <EntryPage title={t("entry.forgot.resetTitle")}>
          <BusyIndicator label={t("account.busy")} />
        </EntryPage>
      );
    case "failed":
      return (
        <EntryPage title={t("entry.forgot.resetTitle")}>
          <Notice kind="error">{failureText(t, state.error)}</Notice>
        </EntryPage>
      );
    case "expired":
      return (
        <EntryPage title={t("entry.forgot.title")}>
          <Notice
            kind="error"
            title={t("entry.forgot.expiredTitle")}
            action={
              <Link to="/forgot-password" className="web-entry-link">
                {t("entry.forgot.again")}
              </Link>
            }
          >
            {t("entry.forgot.expiredText")}
          </Notice>
        </EntryPage>
      );
    case "withCode":
      return (
        <WithCode
          token={token}
          onDone={done}
          onExpired={expired}
          onSwitch={() => setState({ name: "withoutCode", info: state.info })}
        />
      );
    case "withoutCode":
      return (
        <WithoutCode
          token={token}
          info={state.info}
          onDone={done}
          onExpired={expired}
          onSwitch={() => setState({ name: "withCode", info: state.info })}
        />
      );
    case "done":
      return (
        <EntryPage title={t("entry.forgot.doneTitle")}>
          <p>{t("entry.forgot.doneText")}</p>
          <RecoveryCodeDisplay code={state.code} />
          <Link to="/login" className="web-entry-link">
            {t("entry.forgot.toSignIn")}
          </Link>
        </EntryPage>
      );
  }
}

/** The new password typed twice, checked for length and sameness. */
function useNewPassword(t: T) {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [passwordError, setPasswordError] = useState<string>();
  const [repeatError, setRepeatError] = useState<string>();

  // A changed password clears both field errors; an invalid field would
  // otherwise keep the browser from submitting the form.
  function clearErrors(): void {
    setPasswordError(undefined);
    setRepeatError(undefined);
  }

  /** True if the password may be used; otherwise marks the field. */
  function check(): boolean {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(t("entry.passwordTooShort"));
      return false;
    }
    if (password !== repeat) {
      setRepeatError(t("entry.passwordsDiffer"));
      return false;
    }
    return true;
  }

  function fields(busy: boolean, autoFocus: boolean): ReactElement {
    return (
      <>
        <PasswordField
          label={t("entry.newPassword")}
          value={password}
          onChange={(value) => {
            setPassword(value);
            clearErrors();
          }}
          {...(passwordError !== undefined
            ? { errorMessage: passwordError }
            : {})}
          isRequired
          isDisabled={busy}
          autoFocus={autoFocus}
        />
        <PasswordField
          label={t("entry.repeatPassword")}
          value={repeat}
          onChange={(value) => {
            setRepeat(value);
            clearErrors();
          }}
          {...(repeatError !== undefined ? { errorMessage: repeatError } : {})}
          isRequired
          isDisabled={busy}
        />
      </>
    );
  }

  return { password, check, fields };
}

interface StepProps {
  token: string;
  onDone: (code: string) => void;
  onExpired: () => void;
  onSwitch: () => void;
}

/**
 * Reset with the recovery code: the code opens the account key, which is
 * wrapped anew under the new password; all data stays.
 */
function WithCode(props: StepProps): ReactElement {
  const { t } = useI18n("web");
  const { client } = useSession();
  const newPassword = useNewPassword(t);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    if (!newPassword.check()) return;
    setBusy(true);
    setError(undefined);
    try {
      const { wrappedAccountKeyRecovery } = await client.resetRecoveryKey(
        props.token,
        recoveryProofOf(code),
      );
      const { request, recoveryCode } = await prepareResetKeepInWorker(
        code,
        newPassword.password,
        wrappedAccountKeyRecovery,
      );
      await client.completePasswordReset(props.token, request);
      props.onDone(recoveryCode);
    } catch (failure) {
      const kind = failureOf(t, failure);
      if (kind === "expired") {
        props.onExpired();
        return;
      }
      if (kind === "wrongCode") setCodeError(t("entry.signIn.wrongCode"));
      else setError(kind.text);
      setBusy(false);
    }
  }

  return (
    <EntryPage title={t("entry.forgot.resetTitle")}>
      <p>{t("entry.forgot.withCodeIntro")}</p>
      {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
      <form
        className="page-form"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label={t("entry.recoveryCode")}
          value={code}
          onChange={(value) => {
            setCode(value);
            setCodeError(undefined);
          }}
          {...(codeError !== undefined ? { errorMessage: codeError } : {})}
          isRequired
          isDisabled={busy}
          autoFocus
        />
        {newPassword.fields(busy, false)}
        <Button variant="primary" type="submit" isPending={busy}>
          {t("entry.forgot.reset")}
        </Button>
      </form>
      <button
        type="button"
        className="web-entry-link"
        disabled={busy}
        onClick={props.onSwitch}
      >
        {t("entry.forgot.noCode")}
      </button>
    </EntryPage>
  );
}

/**
 * Reset without the recovery code: a new, empty account key after a
 * confirmation naming what is lost; the code of the second factor when it
 * is on.
 */
function WithoutCode(
  props: StepProps & { info: PasswordResetInfo },
): ReactElement {
  const { t } = useI18n("web");
  const { client } = useSession();
  const newPassword = useNewPassword(t);
  const factorRequired = props.info.secondFactorRequired;
  const [totp, setTotp] = useState("");
  const [totpError, setTotpError] = useState<string>();
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reset(): Promise<void> {
    setBusy(true);
    setError(undefined);
    try {
      const { request, recoveryCode } = await prepareResetEmptyInWorker(
        newPassword.password,
      );
      await client.completePasswordReset(props.token, {
        ...request,
        ...(factorRequired ? { totp: cleanCode(totp) } : {}),
      });
      props.onDone(recoveryCode);
    } catch (failure) {
      const kind = failureOf(t, failure);
      if (kind === "expired") {
        props.onExpired();
        return;
      }
      if (kind === "wrongCode") setTotpError(t("entry.signIn.wrongCode"));
      else setError(kind.text);
      setBusy(false);
    }
  }

  return (
    <EntryPage title={t("entry.forgot.withoutCodeTitle")}>
      <Notice kind="warning">{t("entry.forgot.withoutCodeText")}</Notice>
      {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
      <form
        className="page-form"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          if (newPassword.check()) setConfirming(true);
        }}
      >
        {newPassword.fields(busy, true)}
        {factorRequired ? (
          <TextField
            label={t("entry.secondFactorCode")}
            value={totp}
            onChange={(value) => {
              setTotp(value);
              setTotpError(undefined);
            }}
            {...(totpError !== undefined ? { errorMessage: totpError } : {})}
            isRequired
            isDisabled={busy}
          />
        ) : null}
        <Button variant="destructive" type="submit" isPending={busy}>
          {t("entry.forgot.resetEmpty")}
        </Button>
      </form>
      <button
        type="button"
        className="web-entry-link"
        disabled={busy}
        onClick={props.onSwitch}
      >
        {t("entry.forgot.haveCode")}
      </button>
      <ConfirmDialog
        title={t("entry.forgot.confirmTitle")}
        destructive
        lost={
          <ul>
            <li>{t("entry.forgot.lost1")}</li>
            <li>{t("entry.forgot.lost2")}</li>
          </ul>
        }
        confirmLabel={t("entry.forgot.resetEmpty")}
        isOpen={confirming}
        onOpenChange={setConfirming}
        onConfirm={reset}
      />
    </EntryPage>
  );
}
