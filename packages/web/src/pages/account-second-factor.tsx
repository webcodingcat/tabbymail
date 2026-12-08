import type { TotpStartResponse } from "@tabbymail/core";
import {
  Badge,
  Button,
  Notice,
  PasswordField,
  TextField,
} from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type FormEvent, type ReactElement } from "react";
import { deriveAuthKeyInWorker } from "../kdf.js";
import { QrCode } from "../qr-code.js";
import { useSession } from "../session.js";
import {
  AccountSection,
  cleanCode,
  codeOf,
  failureText,
  type T,
} from "./account-parts.js";

/** The key of the authenticator app in groups of four, as apps show it. */
function grouped(secret: string): string {
  return (secret.match(/.{1,4}/g) ?? []).join(" ");
}

/**
 * Second factor: on or off. Switching on shows the QR code and the key and
 * is on only after a correct code; switching off needs the password and a
 * current code.
 */
export function SecondFactorSection(): ReactElement {
  const { t } = useI18n("web");
  const { me } = useSession();
  const on = me?.secondFactorOn === true;
  return (
    <AccountSection
      title={t("account.factor.title")}
      aside={
        <Badge tone={on ? "accent" : "neutral"}>
          {on ? t("account.factor.on") : t("account.factor.off")}
        </Badge>
      }
    >
      {on ? <SwitchOff /> : <SwitchOn />}
    </AccountSection>
  );
}

/** Messages of a failed step: reads the account again on a state conflict. */
function useFailure(): (failure: unknown) => string | undefined {
  const { t } = useI18n("web");
  const { handleError, refresh } = useSession();
  return (failure) => {
    if (handleError(failure)) return undefined;
    const code = codeOf(failure);
    if (code === "second_factor_active" || code === "second_factor_off") {
      // Changed in another session: show the current state.
      void refresh().catch(handleError);
      return undefined;
    }
    return failureText(t, failure);
  };
}

function SwitchOn(): ReactElement {
  const { t } = useI18n("web");
  const { client, refresh, handleError } = useSession();
  const failed = useFailure();
  const [setup, setSetup] = useState<TotpStartResponse | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function start(): Promise<void> {
    setBusy(true);
    setError(undefined);
    try {
      setSetup(await client.startTotp());
      setCode("");
      setCodeError(undefined);
    } catch (failure) {
      setError(failed(failure));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(): Promise<void> {
    setBusy(true);
    setError(undefined);
    try {
      await client.confirmTotp(cleanCode(code));
      await refresh().catch(handleError);
    } catch (failure) {
      if (codeOf(failure) === "invalid_code") {
        setCodeError(t("account.factor.wrongCode"));
      } else {
        setError(failed(failure));
      }
    } finally {
      setBusy(false);
    }
  }

  const errorNotice =
    error !== undefined ? <Notice kind="error">{error}</Notice> : null;
  if (setup === null) {
    return (
      <div className="web-account-form">
        <p className="web-account-muted">{t("account.factor.offText")}</p>
        {errorNotice}
        <Button isPending={busy} onPress={() => void start()}>
          {t("account.factor.switchOn")}
        </Button>
      </div>
    );
  }
  return (
    <form
      className="web-account-form"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void confirm();
      }}
    >
      <QrCode value={setup.uri} label={t("account.factor.qr")} />
      <p>
        {t("account.factor.scan")}{" "}
        <code className="web-account-code">{grouped(setup.secret)}</code>
      </p>
      {errorNotice}
      <CodeField
        t={t}
        value={code}
        error={codeError}
        busy={busy}
        onChange={(value) => {
          setCode(value);
          setCodeError(undefined);
        }}
      />
      <Button variant="primary" type="submit" isPending={busy}>
        {t("account.factor.confirm")}
      </Button>
    </form>
  );
}

function SwitchOff(): ReactElement {
  const { t } = useI18n("web");
  const { client, refresh, handleError } = useSession();
  const failed = useFailure();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function switchOff(): Promise<void> {
    setBusy(true);
    setError(undefined);
    try {
      const keys = await client.keys();
      const authKey = await deriveAuthKeyInWorker(password, keys.kdf);
      await client.disableTotp({ authKey, code: cleanCode(code) });
      await refresh().catch(handleError);
    } catch (failure) {
      if (codeOf(failure) === "invalid_credentials") setWrong(true);
      else setError(failed(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="web-account-form"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void switchOff();
      }}
    >
      <Notice kind="success">{t("account.factor.done")}</Notice>
      <p className="web-account-muted">{t("account.factor.offNeeds")}</p>
      {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
      <PasswordField
        label={t("account.password.current")}
        value={password}
        onChange={(value) => {
          setPassword(value);
          setWrong(false);
        }}
        {...(wrong ? { errorMessage: t("account.password.wrongOrCode") } : {})}
        isRequired
        isDisabled={busy}
      />
      <CodeField
        t={t}
        value={code}
        error={undefined}
        busy={busy}
        onChange={(value) => {
          setCode(value);
          setWrong(false);
        }}
      />
      <Button type="submit" isPending={busy}>
        {t("account.factor.switchOff")}
      </Button>
    </form>
  );
}

function CodeField(props: {
  t: T;
  value: string;
  error: string | undefined;
  busy: boolean;
  onChange: (value: string) => void;
}): ReactElement {
  return (
    <TextField
      label={props.t("account.factor.code")}
      value={props.value}
      onChange={props.onChange}
      {...(props.error !== undefined ? { errorMessage: props.error } : {})}
      isRequired
      isDisabled={props.busy}
    />
  );
}
