import {
  ServiceError,
  WrongSecretError,
  type SetRecoveryCodeRequest,
  type TotpStartResponse,
} from "@tabbymail/core";
import {
  BusyIndicator,
  Button,
  Notice,
  PasswordField,
  TextField,
} from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import { EntryPage } from "../frame.js";
import { prepareRecoveryCodeInWorker } from "../kdf.js";
import { QrCode } from "../qr-code.js";
import { useSession } from "../session.js";
import { RecoveryCodeConfirm } from "./setup.js";

function hasCode(error: unknown, code: string): boolean {
  return error instanceof ServiceError && error.code === code;
}

/**
 * The steps a sign-in with the recovery code leaves open, before anything
 * else: first a new recovery code, then a new second factor.
 */
export function RecoverySetupPage(): ReactElement {
  const { me } = useSession();
  return me?.requiredSteps.includes("recoveryCode") === true ? (
    <NewRecoveryCode />
  ) : (
    <ConnectSecondFactor />
  );
}

type CodeState =
  | { name: "password" }
  | { name: "preparing"; password: string }
  | {
      name: "code";
      code: string;
      request: Omit<SetRecoveryCodeRequest, "totp">;
    };

/**
 * A new recovery code wrapping the account key under the password of the
 * sign-in. After a reload the password is no longer in memory and is asked
 * for again.
 */
function NewRecoveryCode(): ReactElement {
  const { t } = useI18n("web");
  const {
    client,
    refresh,
    handleError,
    recoveryPassword,
    setRecoveryPassword,
  } = useSession();
  const [state, setState] = useState<CodeState>(() => {
    const password = recoveryPassword();
    return password === null
      ? { name: "password" }
      : { name: "preparing", password };
  });
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  function failed(failure: unknown): void {
    if (handleError(failure)) return;
    setError(
      failure instanceof WrongSecretError ||
        hasCode(failure, "invalid_credentials")
        ? t("entry.signIn.wrong")
        : hasCode(failure, "network_error")
          ? t("entry.unreachable")
          : t("entry.failed"),
    );
  }

  const preparing = state.name === "preparing" ? state.password : null;
  useEffect(() => {
    if (preparing === null) return;
    let active = true;
    client
      .keys()
      .then((keys) => prepareRecoveryCodeInWorker(preparing, keys))
      .then(
        ({ request, recoveryCode }) => {
          if (active) setState({ name: "code", code: recoveryCode, request });
        },
        (failure: unknown) => {
          if (!active) return;
          failed(failure);
          setState({ name: "password" });
        },
      );
    return () => {
      active = false;
    };
  }, [client, preparing]);

  async function save(request: Omit<SetRecoveryCodeRequest, "totp">) {
    setBusy(true);
    setError(undefined);
    try {
      await client.setRecoveryCode(request);
      setRecoveryPassword(null);
      // The open steps shrink to the second factor.
      await refresh();
    } catch (failure) {
      failed(failure);
      setBusy(false);
    }
  }

  if (state.name === "code") {
    return (
      <RecoveryCodeConfirm
        code={state.code}
        title={t("entry.signIn.newCodeTitle")}
        intro={t("entry.signIn.newCodeIntro")}
        submit={t("entry.signIn.continue")}
        pending={busy}
        {...(error !== undefined ? { error } : {})}
        onConfirm={() => void save(state.request)}
      />
    );
  }

  return (
    <EntryPage title={t("entry.signIn.newCodeTitle")}>
      {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
      {state.name === "preparing" ? (
        <BusyIndicator label={t("account.busy")} />
      ) : (
        <form
          className="page-form"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            setError(undefined);
            setState({ name: "preparing", password: typed });
          }}
        >
          <PasswordField
            label={t("entry.password")}
            value={typed}
            onChange={setTyped}
            isRequired
            autoFocus
          />
          <Button variant="primary" type="submit">
            {t("entry.signIn.continue")}
          </Button>
        </form>
      )}
    </EntryPage>
  );
}

/** Connects a new authenticator app: QR code, key in groups of four, code. */
function ConnectSecondFactor(): ReactElement {
  const { t } = useI18n("web");
  const { client, refresh, handleError } = useSession();
  const [factor, setFactor] = useState<TotpStartResponse | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  function messageOf(failure: unknown): string {
    if (hasCode(failure, "invalid_code")) return t("entry.signIn.wrongCode");
    if (hasCode(failure, "network_error")) return t("entry.unreachable");
    return t("entry.failed");
  }

  useEffect(() => {
    let active = true;
    client.startTotp().then(
      (started) => {
        if (active) setFactor(started);
      },
      (failure: unknown) => {
        if (!active || handleError(failure)) return;
        setError(messageOf(failure));
      },
    );
    return () => {
      active = false;
    };
  }, [client, handleError]);

  async function connect(): Promise<void> {
    setBusy(true);
    setError(undefined);
    try {
      await client.confirmTotp(code.trim());
      // No step left: the page that was asked for opens.
      await refresh();
    } catch (failure) {
      if (!handleError(failure)) setError(messageOf(failure));
      setBusy(false);
    }
  }

  return (
    <EntryPage title={t("entry.signIn.connectTitle")}>
      <Notice kind="info">{t("entry.signIn.connectText")}</Notice>
      {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
      {factor === null ? (
        error === undefined ? (
          <BusyIndicator label={t("account.busy")} />
        ) : null
      ) : (
        <>
          <QrCode value={factor.uri} label={t("entry.signIn.qr")} />
          <p>
            {t("entry.signIn.scan")}{" "}
            <code className="web-entry-code">
              {factor.secret.replace(/(.{4})(?=.)/g, "$1 ")}
            </code>
          </p>
          <form
            className="page-form"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              void connect();
            }}
          >
            <TextField
              label={t("entry.secondFactorCode")}
              value={code}
              onChange={setCode}
              isRequired
              isDisabled={busy}
              autoFocus
            />
            <Button variant="primary" type="submit" isPending={busy}>
              {t("entry.signIn.connect")}
            </Button>
          </form>
        </>
      )}
    </EntryPage>
  );
}
