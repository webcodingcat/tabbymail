import "./web-entry.css";
import { useState, type ReactElement, type ReactNode } from "react";
import {
  Button,
  Checkbox,
  ConfirmDialog,
  LanguageSelect,
  Notice,
  PasswordField,
  RecoveryCodeDisplay,
  TextField,
} from "../../src/blocks/index.js";
import { useI18n } from "../../src/i18n/index.js";
import type { DraftView } from "../registry.js";
import { useDraftTexts } from "../texts.js";
import * as texts from "./web-entry.texts.js";

// The pages a user reaches before or without signing in: from an invitation,
// from a mailed link, or to sign in. Sample data is invented.

const SAMPLE = {
  userName: "anna",
  address: "anna.berg@example.org",
  recoveryCode: "K7QM4XTR9BWD2HNP6FJCV3LAG5SEYU8R",
  newRecoveryCode: "M4TX8QRK2WDN7HPB5CJF9LZEV6GAU3YS",
  factorKey: "MFRG GZDF MZTW Q2LK NNWG 23TP OBYX E3LT",
  invitationValidUntil: new Date(2026, 11, 15, 14, 30),
};

type T = ReturnType<typeof useWebEntryTexts>;

function useWebEntryTexts() {
  return useDraftTexts("web-entry", texts);
}

/** The frame every web page shares: name, one centred column, language. */
function WebPage(props: { title: string; children: ReactNode }): ReactElement {
  const t = useWebEntryTexts();
  return (
    <div className="web-entry">
      <header className="web-entry-header">
        <span className="web-entry-product">{t("product")}</span>
      </header>
      <main className="web-entry-main">
        <h1>{props.title}</h1>
        {props.children}
      </main>
      <footer className="web-entry-footer">
        <LanguageSelect />
      </footer>
    </div>
  );
}

function Form(props: { children: ReactNode }): ReactElement {
  return (
    <form className="web-entry-form" onSubmit={(e) => e.preventDefault()}>
      {props.children}
    </form>
  );
}

function DraftLink(props: { to: string; children: ReactNode }): ReactElement {
  return (
    <a className="web-entry-link" href={`#${props.to}`}>
      {props.children}
    </a>
  );
}

// ---- Account setup ------------------------------------------------------

function AccountSetup(props: { state: string }): ReactElement {
  const t = useWebEntryTexts();
  const { language } = useI18n("blocks");
  const { state } = props;
  if (state === "expired") {
    return (
      <WebPage title={t("setup.title")}>
        <Notice kind="error" title={t("setup.expiredTitle")}>
          {t("setup.expiredText")}
        </Notice>
      </WebPage>
    );
  }
  if (state === "recovery-code" || state === "wrong-group") {
    return (
      <RecoveryCodeConfirm
        t={t}
        title={t("setup.codeTitle")}
        intro={t("setup.codeIntro")}
        code={SAMPLE.recoveryCode}
        submit={t("setup.finish")}
        wrong={state === "wrong-group"}
      />
    );
  }
  const busy = state === "busy";
  return (
    <WebPage title={t("setup.title")}>
      <p>{t("setup.intro", { userName: SAMPLE.userName })}</p>
      <Form>
        <TextField label={t("userName")} value={SAMPLE.userName} isDisabled />
        <PasswordField
          label={t("password")}
          defaultValue={busy ? "correct horse battery" : ""}
          isRequired
          isDisabled={busy}
          autoFocus
        />
        <PasswordField
          label={t("repeatPassword")}
          defaultValue={busy ? "correct horse battery" : ""}
          isRequired
          isDisabled={busy}
        />
        <Button variant="primary" type="submit" isPending={busy}>
          {t("setup.submit")}
        </Button>
      </Form>
      <p className="web-entry-small">
        {t("setup.validity", {
          date: SAMPLE.invitationValidUntil.toLocaleString(
            language === "de" ? "de-DE" : "en-US",
            { dateStyle: "long", timeStyle: "short" },
          ),
        })}
      </p>
    </WebPage>
  );
}

/** A recovery code shown once, confirmed by a tick and its last group. */
function RecoveryCodeConfirm(props: {
  t: T;
  title: string;
  intro: string;
  code: string;
  submit: string;
  wrong: boolean;
}): ReactElement {
  const { t } = props;
  const [saved, setSaved] = useState(props.wrong);
  const [group, setGroup] = useState(props.wrong ? "V3LQ" : "");
  return (
    <WebPage title={props.title}>
      <p>{props.intro}</p>
      <RecoveryCodeDisplay code={props.code} />
      <Form>
        <Checkbox isSelected={saved} onChange={setSaved}>
          {t("setup.saved")}
        </Checkbox>
        <TextField
          label={t("setup.lastGroup")}
          value={group}
          onChange={setGroup}
          description={t("setup.lastGroupHint")}
          {...(props.wrong ? { errorMessage: t("setup.lastGroupWrong") } : {})}
          isRequired
        />
        <Button
          variant="primary"
          type="submit"
          isDisabled={!saved || group.trim().length !== 4}
        >
          {props.submit}
        </Button>
      </Form>
    </WebPage>
  );
}

// ---- Sign-in ------------------------------------------------------------

function SignIn(props: { state: string }): ReactElement {
  const t = useWebEntryTexts();
  const { state } = props;
  if (state === "second-factor" || state === "second-factor-recovery") {
    const recovery = state === "second-factor-recovery";
    return (
      <WebPage title={t("signIn.title")}>
        <p>
          {recovery ? t("signIn.recoveryIntro") : t("signIn.secondFactorIntro")}
        </p>
        <Form>
          <TextField
            key={state}
            label={recovery ? t("recoveryCode") : t("secondFactorCode")}
            isRequired
            autoFocus
          />
          <Button variant="primary" type="submit">
            {t("signIn.submit")}
          </Button>
        </Form>
        {recovery ? (
          <DraftLink to="web-sign-in/second-factor">
            {t("signIn.useAuthenticator")}
          </DraftLink>
        ) : (
          <DraftLink to="web-sign-in/second-factor-recovery">
            {t("signIn.useRecovery")}
          </DraftLink>
        )}
      </WebPage>
    );
  }
  if (state === "new-recovery-code") {
    return (
      <RecoveryCodeConfirm
        t={t}
        title={t("signIn.newCodeTitle")}
        intro={t("signIn.newCodeIntro")}
        code={SAMPLE.newRecoveryCode}
        submit={t("signIn.continue")}
        wrong={false}
      />
    );
  }
  if (state === "connect-second-factor") {
    return (
      <WebPage title={t("signIn.connectTitle")}>
        <Notice kind="info">{t("signIn.connectText")}</Notice>
        <div className="web-entry-qr" role="img" aria-label={t("signIn.qr")}>
          {t("signIn.qr")}
        </div>
        <p>
          {t("signIn.scan")}{" "}
          <code className="web-entry-code">{SAMPLE.factorKey}</code>
        </p>
        <Form>
          <TextField label={t("secondFactorCode")} isRequired autoFocus />
          <Button variant="primary" type="submit">
            {t("signIn.connect")}
          </Button>
        </Form>
      </WebPage>
    );
  }
  const busy = state === "busy";
  const error = state === "error";
  return (
    <WebPage title={t("signIn.title")}>
      {error ? <Notice kind="error">{t("signIn.wrong")}</Notice> : null}
      <Form>
        <TextField
          label={t("userName")}
          defaultValue={busy || error ? SAMPLE.userName : ""}
          isRequired
          isDisabled={busy}
          autoFocus
        />
        <PasswordField
          label={t("password")}
          defaultValue={busy ? "correct horse battery" : ""}
          isRequired
          isDisabled={busy}
        />
        <Button variant="primary" type="submit" isPending={busy}>
          {t("signIn.submit")}
        </Button>
      </Form>
      <DraftLink to="web-forgot-password/default">
        {t("signIn.forgot")}
      </DraftLink>
    </WebPage>
  );
}

// ---- Confirm contact address ----------------------------------------------

function ConfirmAddress(props: { state: string }): ReactElement {
  const t = useWebEntryTexts();
  if (props.state === "expired") {
    return (
      <WebPage title={t("confirmAddress.title")}>
        <Notice kind="error" title={t("confirmAddress.expiredTitle")}>
          {t("confirmAddress.expiredText")}
        </Notice>
      </WebPage>
    );
  }
  return (
    <WebPage title={t("confirmAddress.title")}>
      <Notice kind="success" title={t("confirmAddress.doneTitle")}>
        {t("confirmAddress.doneText", { address: SAMPLE.address })}
      </Notice>
      <DraftLink to="web-my-account/default">
        {t("confirmAddress.toAccount")}
      </DraftLink>
    </WebPage>
  );
}

// ---- Forgot password ------------------------------------------------------

function ForgotPassword(props: { state: string }): ReactElement {
  const t = useWebEntryTexts();
  const { state } = props;
  switch (state) {
    case "sent":
      return (
        <WebPage title={t("forgot.title")}>
          <Notice kind="success" title={t("forgot.sentTitle")}>
            {t("forgot.sentText")}
          </Notice>
        </WebPage>
      );
    case "with-code":
      return <ResetWithCode t={t} />;
    case "without-code":
    case "confirm-without":
      return <ResetWithoutCode t={t} confirm={state === "confirm-without"} />;
    case "done":
      return (
        <WebPage title={t("forgot.doneTitle")}>
          <p>{t("forgot.doneText")}</p>
          <RecoveryCodeDisplay code="P2RD8ZKW5MXT7CQB3HJN4YFEL9GVA6US" />
          <DraftLink to="web-sign-in/default">{t("forgot.toSignIn")}</DraftLink>
        </WebPage>
      );
    case "expired":
      return (
        <WebPage title={t("forgot.title")}>
          <Notice
            kind="error"
            title={t("forgot.expiredTitle")}
            action={
              <DraftLink to="web-forgot-password/default">
                {t("forgot.again")}
              </DraftLink>
            }
          >
            {t("forgot.expiredText")}
          </Notice>
        </WebPage>
      );
    default:
      return (
        <WebPage title={t("forgot.title")}>
          <p>{t("forgot.requestIntro")}</p>
          <Form>
            <TextField label={t("userName")} isRequired autoFocus />
            <Button variant="primary" type="submit">
              {t("forgot.send")}
            </Button>
          </Form>
        </WebPage>
      );
  }
}

function NewPasswordFields(props: { t: T }): ReactElement {
  const { t } = props;
  return (
    <>
      <PasswordField label={t("newPassword")} isRequired />
      <PasswordField label={t("repeatPassword")} isRequired />
    </>
  );
}

/** The recovery code also stands in for the second factor: no code asked. */
function ResetWithCode(props: { t: T }): ReactElement {
  const { t } = props;
  return (
    <WebPage title={t("forgot.resetTitle")}>
      <p>{t("forgot.withCodeIntro")}</p>
      <Form>
        <TextField label={t("recoveryCode")} isRequired autoFocus />
        <NewPasswordFields t={t} />
        <Button variant="primary" type="submit">
          {t("forgot.reset")}
        </Button>
      </Form>
      <DraftLink to="web-forgot-password/without-code">
        {t("forgot.noCode")}
      </DraftLink>
    </WebPage>
  );
}

/** The empty restart; the sample account has the second factor on, so its code is required. */
function ResetWithoutCode(props: { t: T; confirm: boolean }): ReactElement {
  const { t } = props;
  const [open, setOpen] = useState(props.confirm);
  return (
    <WebPage title={t("forgot.withoutCodeTitle")}>
      <Notice kind="warning">{t("forgot.withoutCodeText")}</Notice>
      <Form>
        <NewPasswordFields t={t} />
        <TextField label={t("secondFactorCode")} isRequired />
        <Button variant="destructive" onPress={() => setOpen(true)}>
          {t("forgot.resetEmpty")}
        </Button>
      </Form>
      <DraftLink to="web-forgot-password/with-code">
        {t("forgot.haveCode")}
      </DraftLink>
      <ConfirmDialog
        title={t("forgot.confirmTitle")}
        destructive
        lost={
          <ul>
            <li>{t("forgot.lost1")}</li>
            <li>{t("forgot.lost2")}</li>
          </ul>
        }
        confirmLabel={t("forgot.resetEmpty")}
        isOpen={open}
        onOpenChange={setOpen}
        onConfirm={() => {
          window.location.hash = "web-forgot-password/done";
        }}
      />
    </WebPage>
  );
}

export const views: readonly DraftView[] = [
  {
    id: "web-account-setup",
    name: "Account setup",
    surface: "web",
    states: ["default", "busy", "recovery-code", "wrong-group", "expired"],
    render: (state) => <AccountSetup state={state} />,
  },
  {
    id: "web-sign-in",
    name: "Sign-in",
    surface: "web",
    states: [
      "default",
      "busy",
      "error",
      "second-factor",
      "second-factor-recovery",
      "new-recovery-code",
      "connect-second-factor",
    ],
    render: (state) => <SignIn state={state} />,
  },
  {
    id: "web-confirm-contact-address",
    name: "Confirm contact address",
    surface: "web",
    states: ["default", "expired"],
    render: (state) => <ConfirmAddress state={state} />,
  },
  {
    id: "web-forgot-password",
    name: "Forgot password",
    surface: "web",
    states: [
      "default",
      "sent",
      "with-code",
      "without-code",
      "confirm-without",
      "done",
      "expired",
    ],
    render: (state) => <ForgotPassword state={state} />,
  },
];
