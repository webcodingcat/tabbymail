import {
  ServiceError,
  recoveryCode,
  type InvitationInfo,
} from "@tabbymail/core";
import {
  BusyIndicator,
  Button,
  Checkbox,
  Notice,
  PasswordField,
  RecoveryCodeDisplay,
  TextField,
} from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import { EntryPage } from "../frame.js";
import { prepareSetupInWorker } from "../kdf.js";
import { useRouter } from "../router.js";
import { useSession } from "../session.js";

const MIN_PASSWORD_LENGTH = 10;

type State =
  | { name: "checking" }
  | { name: "expired" }
  | { name: "failed"; unreachable: boolean }
  | { name: "form"; invitation: InvitationInfo }
  | { name: "code"; code: string };

function isInvalidInvitation(error: unknown): boolean {
  return error instanceof ServiceError && error.code === "invalid_invitation";
}

function isUnreachable(error: unknown): boolean {
  return error instanceof ServiceError && error.code === "network_error";
}

/** Account setup from the invitation in the route. */
export function SetupPage(): ReactElement {
  const { t } = useI18n("web");
  const { route } = useRouter();
  const { client } = useSession();
  const token = route.name === "invite" ? route.token : "";
  const [state, setState] = useState<State>({ name: "checking" });

  useEffect(() => {
    let active = true;
    client.getInvitation(token).then(
      (invitation) => {
        if (active) setState({ name: "form", invitation });
      },
      (error: unknown) => {
        if (!active) return;
        setState(
          isInvalidInvitation(error)
            ? { name: "expired" }
            : { name: "failed", unreachable: isUnreachable(error) },
        );
      },
    );
    return () => {
      active = false;
    };
  }, [client, token]);

  switch (state.name) {
    case "checking":
      return (
        <EntryPage title={t("entry.setup.title")}>
          <BusyIndicator label={t("account.busy")} />
        </EntryPage>
      );
    case "expired":
      return (
        <EntryPage title={t("entry.setup.title")}>
          <Notice kind="error" title={t("entry.setup.expiredTitle")}>
            {t("entry.setup.expiredText")}
          </Notice>
        </EntryPage>
      );
    case "failed":
      return (
        <EntryPage title={t("entry.setup.title")}>
          <Notice kind="error">
            {state.unreachable ? t("entry.unreachable") : t("entry.failed")}
          </Notice>
        </EntryPage>
      );
    case "form":
      return (
        <PasswordForm
          token={token}
          invitation={state.invitation}
          onDone={(code) => setState({ name: "code", code })}
          onExpired={() => setState({ name: "expired" })}
        />
      );
    case "code":
      return <CodeConfirm code={state.code} />;
  }
}

/** The new password, asked twice; the keys are derived in the worker. */
function PasswordForm(props: {
  token: string;
  invitation: InvitationInfo;
  onDone: (code: string) => void;
  onExpired: () => void;
}): ReactElement {
  const { t, language } = useI18n("web");
  const { client } = useSession();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [passwordError, setPasswordError] = useState<string>();
  const [repeatError, setRepeatError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  // A changed password clears both field errors; an invalid field would
  // otherwise keep the browser from submitting the form.
  function clearErrors(): void {
    setPasswordError(undefined);
    setRepeatError(undefined);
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
      const { recoveryCode: code } = await client.acceptInvitation(
        props.token,
        password,
        language,
        prepareSetupInWorker,
      );
      props.onDone(code);
    } catch (failure) {
      if (isInvalidInvitation(failure)) {
        props.onExpired();
        return;
      }
      setError(
        isUnreachable(failure) ? t("entry.unreachable") : t("entry.failed"),
      );
      setBusy(false);
    }
  }

  return (
    <EntryPage title={t("entry.setup.title")}>
      <p>{t("entry.setup.intro", { userName: props.invitation.username })}</p>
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
          value={props.invitation.username}
          isDisabled
        />
        <PasswordField
          label={t("entry.password")}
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
          autoFocus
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
        <Button variant="primary" type="submit" isPending={busy}>
          {t("entry.setup.submit")}
        </Button>
      </form>
      <p className="web-entry-small">
        {t("entry.setup.validity", {
          date: new Date(props.invitation.expiresAt).toLocaleString(
            language === "de" ? "de-DE" : "en-US",
            { dateStyle: "long", timeStyle: "short" },
          ),
        })}
      </p>
    </EntryPage>
  );
}

/** The new recovery code of account setup; afterwards sign-in opens. */
function CodeConfirm(props: { code: string }): ReactElement {
  const { t } = useI18n("web");
  const { navigate } = useRouter();
  return (
    <RecoveryCodeConfirm
      code={props.code}
      title={t("entry.setup.codeTitle")}
      intro={t("entry.setup.codeIntro")}
      submit={t("entry.setup.finish")}
      // Leaving the page drops the code; it is never shown again.
      onConfirm={() => navigate("/login", { replace: true })}
    />
  );
}

/**
 * A recovery code, shown once and confirmed by a tick and its last group;
 * `onConfirm` runs once both are right. `error` and `pending` show the
 * state of what `onConfirm` started.
 */
export function RecoveryCodeConfirm(props: {
  code: string;
  title: string;
  intro: string;
  submit: string;
  onConfirm: () => void;
  pending?: boolean;
  error?: string;
}): ReactElement {
  const { t } = useI18n("web");
  const [saved, setSaved] = useState(false);
  const [group, setGroup] = useState("");
  const [wrong, setWrong] = useState(false);
  const typed = group.replace(/[\s-]+/g, "").toUpperCase();

  function finish(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (typed !== recoveryCode.lastGroup(props.code)) {
      setWrong(true);
      return;
    }
    props.onConfirm();
  }

  return (
    <EntryPage title={props.title}>
      <p>{props.intro}</p>
      {props.error !== undefined ? (
        <Notice kind="error">{props.error}</Notice>
      ) : null}
      <RecoveryCodeDisplay code={props.code} />
      <form className="page-form" onSubmit={finish}>
        <Checkbox isSelected={saved} onChange={setSaved}>
          {t("entry.setup.saved")}
        </Checkbox>
        <TextField
          label={t("entry.setup.lastGroup")}
          value={group}
          onChange={(value) => {
            setGroup(value);
            setWrong(false);
          }}
          description={t("entry.setup.lastGroupHint")}
          {...(wrong ? { errorMessage: t("entry.setup.lastGroupWrong") } : {})}
          isRequired
        />
        <Button
          variant="primary"
          type="submit"
          isPending={props.pending === true}
          isDisabled={!saved || typed.length !== 4}
        >
          {props.submit}
        </Button>
      </form>
    </EntryPage>
  );
}
