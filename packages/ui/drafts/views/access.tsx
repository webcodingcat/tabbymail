import "./access.css";
import { useState, type FormEvent, type ReactElement } from "react";
import {
  Button,
  ConfirmDialog,
  Notice,
  PasswordField,
  TextField,
} from "../../src/blocks/index.js";
import type { DraftView } from "../registry.js";
import { useDraftTexts } from "../texts.js";
import * as texts from "./access.texts.js";

// Sign-in, Unlock and Paused: the screens before the main window. Drafts
// send nothing; a submit only shows the busy state.

type T = ReturnType<typeof useDraftTexts>;

function useSubmit(state: string): {
  busy: boolean;
  onSubmit: (event: FormEvent) => void;
} {
  const [busy, setBusy] = useState(state === "busy");
  return {
    busy,
    onSubmit: (event) => {
      event.preventDefault();
      setBusy(true);
    },
  };
}

/** Step one: Tabbymail server, user name and password. */
function SignIn(props: { state: string }): ReactElement {
  const t = useDraftTexts("access", texts);
  const { busy, onSubmit } = useSubmit(props.state);
  const error = props.state === "error";
  return (
    <form className="access-sign-in" onSubmit={onSubmit}>
      <h1 className="access-title">{t("signIn.title")}</h1>
      {error ? (
        <Notice kind="error" title={t("signIn.errorTitle")}>
          {t("signIn.error")}
        </Notice>
      ) : null}
      <TextField
        label={t("signIn.serviceAddress")}
        type="url"
        defaultValue="https://mail.example.org"
        isRequired
        isDisabled={busy}
      />
      <TextField
        label={t("signIn.userName")}
        defaultValue="anna"
        isRequired
        isDisabled={busy}
      />
      <PasswordField
        label={t("signIn.password")}
        defaultValue={error ? "wrong password" : "correct horse"}
        isRequired
        isDisabled={busy}
        autoFocus={error}
      />
      <Button variant="primary" type="submit" isPending={busy}>
        {t("signIn.submit")}
      </Button>
    </form>
  );
}

/** Step two, only when the second factor is on: the code from the
 *  authenticator app. The recovery code works only in the web interface. */
function SecondFactor(props: { state: string }): ReactElement {
  const t = useDraftTexts("access", texts);
  const { busy, onSubmit } = useSubmit(props.state);
  const error = props.state === "second-factor-error";
  return (
    <form className="access-sign-in" onSubmit={onSubmit}>
      <h1 className="access-title">{t("signIn.title")}</h1>
      {error ? (
        <Notice kind="error" title={t("signIn.errorTitle")}>
          {t("secondFactor.error")}
        </Notice>
      ) : null}
      <p className="access-text">{t("secondFactor.intro")}</p>
      <TextField
        label={t("secondFactor.code")}
        {...(error ? { defaultValue: "123456" } : {})}
        isRequired
        isDisabled={busy}
        autoFocus
      />
      <Button variant="primary" type="submit" isPending={busy}>
        {t("signIn.submit")}
      </Button>
      <div className="access-help">
        <h2 className="access-help-title">{t("secondFactor.noAccess")}</h2>
        <p className="access-text">{t("secondFactor.noAccessHelp")}</p>
      </div>
    </form>
  );
}

/** "Sign out from this computer" with its confirmation; open in state "sign-out". */
function SignOut(props: {
  t: T;
  state: string;
  paused?: boolean;
}): ReactElement {
  const { t } = props;
  const [open, setOpen] = useState(props.state === "sign-out");
  return (
    <div className="access-sign-out">
      <Button variant="destructive" onPress={() => setOpen(true)}>
        {t("signOut.button")}
      </Button>
      <ConfirmDialog
        title={t("signOut.title")}
        destructive
        lost={
          props.paused === true ? (
            // After a reset without the recovery code the account on the
            // Tabbymail server is empty: nothing returns after the next sign-in.
            <p>{t("signOut.lostPaused")}</p>
          ) : (
            <>
              <p>{t("signOut.lost")}</p>
              <p>{t("signOut.unsent")}</p>
            </>
          )
        }
        confirmLabel={t("signOut.confirm")}
        isOpen={open}
        onOpenChange={setOpen}
        onConfirm={() => undefined}
      />
    </div>
  );
}

function Unlock(props: { state: string }): ReactElement {
  const t = useDraftTexts("access", texts);
  const { busy, onSubmit } = useSubmit(props.state);
  return (
    <div className="access-screen">
      <form className="access-panel" onSubmit={onSubmit}>
        <h1 className="access-title">{t("unlock.title")}</h1>
        <p className="access-text">{t("unlock.intro")}</p>
        <PasswordField
          label={t("unlock.password")}
          {...(props.state === "error"
            ? { defaultValue: "wrong", errorMessage: t("unlock.error") }
            : {})}
          isDisabled={busy}
          autoFocus
        />
        <Button variant="primary" type="submit" isPending={busy}>
          {t("unlock.submit")}
        </Button>
      </form>
      <SignOut t={t} state={props.state} />
    </div>
  );
}

function Paused(props: { state: string }): ReactElement {
  const t = useDraftTexts("access", texts);
  const { busy, onSubmit } = useSubmit(props.state);
  return (
    <div className="access-screen">
      <form className="access-panel" onSubmit={onSubmit}>
        <h1 className="access-title">{t("paused.title")}</h1>
        <Notice kind="warning" title={t("paused.noticeTitle")}>
          {t("paused.notice")}
        </Notice>
        <p className="access-text">{t("paused.intro")}</p>
        <PasswordField
          label={t("paused.password")}
          {...(props.state === "error"
            ? { defaultValue: "old password", errorMessage: t("paused.error") }
            : {})}
          isDisabled={busy}
          autoFocus
        />
        <Button variant="primary" type="submit" isPending={busy}>
          {t("paused.submit")}
        </Button>
      </form>
      <SignOut t={t} state={props.state} paused />
    </div>
  );
}

export const views: readonly DraftView[] = [
  {
    id: "app-sign-in",
    name: "Sign-in",
    surface: "app-small",
    states: [
      "default",
      "busy",
      "error",
      "second-factor",
      "second-factor-error",
    ],
    render: (state) =>
      state.startsWith("second-factor") ? (
        <SecondFactor state={state} />
      ) : (
        <SignIn state={state} />
      ),
  },
  {
    id: "app-unlock",
    name: "Unlock",
    surface: "app",
    states: ["default", "busy", "error", "sign-out"],
    render: (state) => <Unlock state={state} />,
  },
  {
    id: "app-paused",
    name: "Paused",
    surface: "app",
    states: ["default", "busy", "error", "sign-out"],
    render: (state) => <Paused state={state} />,
  },
];
