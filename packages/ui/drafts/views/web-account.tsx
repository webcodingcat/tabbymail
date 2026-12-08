import "./web-account.css";
import { useState, type ReactElement, type ReactNode } from "react";
import {
  Badge,
  BusyIndicator,
  Button,
  ConfirmDialog,
  EmptyState,
  LanguageSelect,
  List,
  ListRow,
  MenuButton,
  Notice,
  PasswordField,
  RecoveryCodeDisplay,
  TextField,
} from "../../src/blocks/index.js";
import { useI18n } from "../../src/i18n/index.js";
import type { DraftView } from "../registry.js";
import { useDraftTexts } from "../texts.js";
import * as texts from "./web-account.texts.js";

// Drafts of the signed-in web pages: My account, My devices, Administration.
// Sample data is invented; nothing is sent or saved.

type T = ReturnType<typeof useDraftTexts>;
type Page = "account" | "devices" | "admin";

function useTexts(): T {
  return useDraftTexts("web-account", texts);
}

function Shell(props: {
  page: Page;
  title: string;
  children: ReactNode;
}): ReactElement {
  const t = useTexts();
  const links: readonly [Page, string][] = [
    ["account", t("nav.myAccount")],
    ["devices", t("nav.myDevices")],
    ["admin", t("nav.administration")],
  ];
  return (
    <div className="wa-page">
      <header className="wa-header">
        <nav aria-label={t("nav.label")} className="wa-nav">
          {links.map(([page, label]) => (
            <a
              key={page}
              href="#"
              {...(page === props.page ? { "aria-current": "page" } : {})}
            >
              {label}
            </a>
          ))}
        </nav>
        <Button>{t("nav.signOut")}</Button>
      </header>
      <main className="wa-main">
        <h1>{props.title}</h1>
        {props.children}
      </main>
    </div>
  );
}

function Section(props: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <section className="wa-section">
      <h2>
        {props.title}
        {props.aside}
      </h2>
      {props.children}
    </section>
  );
}

// ---- My account -----------------------------------------------------------

const FACTOR_KEY = "JBSW Y3DP EHPK 3PXP";
const FACTOR_CODES = [
  "7KQ2-M9XD",
  "P4TZ-8RWA",
  "C3NH-V6JE",
  "W8YB-2FLQ",
  "D5GS-K7UM",
  "R2VX-9HTC",
  "N6AE-4QZP",
  "H9MW-3DKS",
  "B7UF-5LYR",
  "T4JC-8XGN",
];

function MyAccount(props: { state: string }): ReactElement {
  const t = useTexts();
  const { state } = props;
  const replacing = state === "second-factor-replace";
  const factorOn = state === "second-factor-on" || replacing;
  return (
    <Shell page="account" title={t("nav.myAccount")}>
      <Section title={t("password.title")}>
        <form className="wa-form" onSubmit={(e) => e.preventDefault()}>
          <PasswordField
            label={t("password.current")}
            {...(state === "error"
              ? { errorMessage: t("password.wrong") }
              : {})}
          />
          <PasswordField label={t("password.new")} />
          <PasswordField label={t("password.repeat")} />
          {factorOn ? <TextField label={t("password.code")} /> : null}
          <p className="wa-muted">{t("password.note")}</p>
          <Button variant="primary" type="submit">
            {t("password.save")}
          </Button>
        </form>
      </Section>

      <Section title={t("contact.title")}>
        <p>
          <span className="wa-muted">{t("contact.current")}: </span>
          anna@example.org
        </p>
        {state === "contact-pending" ? (
          <Notice kind="info">
            {t("contact.pending", { address: "anna.berg@example.net" })}
          </Notice>
        ) : null}
        <form className="wa-form" onSubmit={(e) => e.preventDefault()}>
          <TextField label={t("contact.new")} type="email" />
          <Button type="submit">{t("contact.save")}</Button>
        </form>
      </Section>

      <Section
        title={t("factor.title")}
        aside={
          <Badge tone={factorOn ? "accent" : "neutral"}>
            {factorOn ? t("factor.on") : t("factor.off")}
          </Badge>
        }
      >
        {state === "second-factor-setup" || replacing ? (
          <div className="wa-form">
            {replacing ? (
              <Notice kind="info" title={t("factor.replaceTitle")}>
                {t("factor.replaceText")}
              </Notice>
            ) : null}
            <div className="wa-qr" role="img" aria-label={t("factor.qr")}>
              {t("factor.qr")}
            </div>
            <p>
              {t("factor.scan")} <code className="wa-code">{FACTOR_KEY}</code>
            </p>
            <TextField label={t("factor.code")} />
            <Button variant="primary">
              {replacing ? t("factor.replace") : t("factor.confirm")}
            </Button>
          </div>
        ) : factorOn ? (
          <div className="wa-form">
            <Notice kind="success" title={t("factor.done")}>
              {t("factor.codesText")}
            </Notice>
            <h3>{t("factor.codesTitle")}</h3>
            <ol className="wa-codes">
              {FACTOR_CODES.map((code) => (
                <li key={code}>
                  <code className="wa-code">{code}</code>
                </li>
              ))}
            </ol>
            <p className="wa-muted">{t("factor.offNeeds")}</p>
            <PasswordField label={t("password.current")} />
            <TextField label={t("factor.code")} />
            <Button>{t("factor.switchOff")}</Button>
          </div>
        ) : (
          <div className="wa-form">
            <p className="wa-muted">{t("factor.offText")}</p>
            <Button>{t("factor.switchOn")}</Button>
          </div>
        )}
      </Section>

      <Section title={t("recovery.title")}>
        {state === "recovery-code" ? (
          <div className="wa-form">
            <Notice kind="success">{t("recovery.created")}</Notice>
            <RecoveryCodeDisplay code="Q7RT4MXK9CWD2HFPL6ZN8BJS3VGA5EYU" />
          </div>
        ) : (
          <div className="wa-form">
            <p className="wa-muted">{t("recovery.text")}</p>
            <PasswordField label={t("password.current")} />
            {factorOn ? <TextField label={t("factor.code")} /> : null}
            <Button>{t("recovery.create")}</Button>
          </div>
        )}
      </Section>

      <section className="wa-section">
        <LanguageSelect />
      </section>
    </Shell>
  );
}

// ---- My devices -----------------------------------------------------------

interface Device {
  id: string;
  name: string;
  kind: "windows" | "macos" | "linux";
  first: Date;
  last: Date;
}

const DEVICES: readonly Device[] = [
  {
    id: "d1",
    name: "Desk at home",
    kind: "windows",
    first: new Date(2026, 2, 14, 9, 12),
    last: new Date(2026, 11, 8, 8, 41),
  },
  {
    id: "d2",
    name: "Laptop",
    kind: "macos",
    first: new Date(2026, 4, 2, 18, 30),
    last: new Date(2026, 11, 7, 21, 5),
  },
  {
    id: "d3",
    name: "Office",
    kind: "linux",
    first: new Date(2026, 8, 21, 7, 55),
    last: new Date(2026, 10, 28, 16, 20),
  },
];

function useDateFormat(): (date: Date) => string {
  const { language } = useI18n("blocks");
  const format = new Intl.DateTimeFormat(
    language === "de" ? "de-DE" : "en-US",
    {
      dateStyle: "medium",
      timeStyle: "short",
    },
  );
  return (date) => format.format(date);
}

function MyDevices(props: { state: string }): ReactElement {
  const t = useTexts();
  const date = useDateFormat();
  const [devices, setDevices] = useState<readonly Device[]>(
    props.state === "empty" ? [] : DEVICES,
  );
  const [removing, setRemoving] = useState<Device | null>(null);
  let body: ReactNode;
  if (props.state === "busy") body = <BusyIndicator label={t("busy")} />;
  else if (props.state === "error")
    body = (
      <Notice kind="error" action={<Button>{t("devices.errorAction")}</Button>}>
        {t("devices.error")}
      </Notice>
    );
  else
    body = (
      <List
        aria-label={t("devices.list")}
        items={devices}
        renderEmpty={() => (
          <EmptyState title={t("devices.empty")}>
            {t("devices.emptyText")}
          </EmptyState>
        )}
      >
        {(device) => (
          <ListRow id={device.id} textValue={device.name}>
            <div className="wa-row">
              <div>
                <strong>{device.name}</strong>
                <div>{t(`kind.${device.kind}`)}</div>
                <div className="wa-muted">
                  {t("devices.firstSignIn", { date: date(device.first) })} ·{" "}
                  {t("devices.lastContact", { date: date(device.last) })}
                </div>
              </div>
              <Button variant="destructive" onPress={() => setRemoving(device)}>
                {t("devices.remove")}
              </Button>
            </div>
          </ListRow>
        )}
      </List>
    );
  return (
    <Shell page="devices" title={t("devices.title")}>
      <div className="wa-box">{body}</div>
      <ConfirmDialog
        title={t("devices.confirmTitle", { name: removing?.name ?? "" })}
        lost={t("devices.lost")}
        confirmLabel={t("devices.remove")}
        destructive
        isOpen={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        onConfirm={() =>
          setDevices((list) => list.filter((d) => d.id !== removing?.id))
        }
      />
    </Shell>
  );
}

// ---- Administration -------------------------------------------------------

interface Account {
  id: string;
  name: string;
  address: string;
  state: "active" | "deactivated" | "invited";
  admin: boolean;
}

const ACCOUNTS: readonly Account[] = [
  {
    id: "anna",
    name: "anna",
    address: "anna@example.org",
    state: "active",
    admin: true,
  },
  {
    id: "ben",
    name: "ben",
    address: "ben.okafor@example.org",
    state: "active",
    admin: false,
  },
  {
    id: "clara",
    name: "clara",
    address: "clara@example.net",
    state: "deactivated",
    admin: false,
  },
  {
    id: "dana",
    name: "dana",
    address: "dana.weiss@example.com",
    state: "invited",
    admin: false,
  },
];

type Confirm = { action: "deactivate" | "delete" | "revoke"; account: Account };

function actionsOf(
  account: Account,
  t: T,
): { id: string; label: string; destructive?: boolean }[] {
  const items: { id: string; label: string; destructive?: boolean }[] = [];
  if (account.state === "active")
    items.push({ id: "deactivate", label: t("admin.deactivate") });
  if (account.state === "deactivated")
    items.push({ id: "reactivate", label: t("admin.reactivate") });
  if (account.state !== "invited")
    items.push(
      account.admin
        ? { id: "revoke", label: t("admin.revoke") }
        : { id: "grant", label: t("admin.grant") },
    );
  items.push({ id: "delete", label: t("admin.delete"), destructive: true });
  return items;
}

const MORE_ICON = (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="currentColor"
    aria-hidden="true"
  >
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

function Administration(props: { state: string }): ReactElement {
  const t = useTexts();
  const [accounts, setAccounts] = useState<readonly Account[]>(() =>
    props.state === "several-admins"
      ? ACCOUNTS.map((a) => (a.id === "ben" ? { ...a, admin: true } : a))
      : ACCOUNTS,
  );
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [copied, setCopied] = useState(false);
  const admins = accounts.filter((a) => a.admin && a.state === "active").length;
  const link = "https://mail.example.org/invite/k3Vq9TzR2mWx7LpB";

  const update = (id: string, change: Partial<Account>): void =>
    setAccounts((list) =>
      list.map((a) => (a.id === id ? { ...a, ...change } : a)),
    );
  const apply = (action: string, account: Account): void => {
    if (action === "reactivate") update(account.id, { state: "active" });
    else if (action === "grant") update(account.id, { admin: true });
    else if (
      action === "deactivate" ||
      action === "delete" ||
      action === "revoke"
    )
      setConfirm({ action, account });
  };
  const confirmed = (): void => {
    if (confirm === null) return;
    const { action, account } = confirm;
    if (action === "delete")
      setAccounts((list) => list.filter((a) => a.id !== account.id));
    else if (action === "deactivate")
      update(account.id, { state: "deactivated" });
    else update(account.id, { admin: false });
  };

  let list: ReactNode;
  if (props.state === "busy") list = <BusyIndicator label={t("busy")} />;
  else if (props.state === "error")
    list = (
      <Notice kind="error" action={<Button>{t("admin.errorAction")}</Button>}>
        {t("admin.error")}
      </Notice>
    );
  else
    list = (
      <List aria-label={t("admin.accounts")} items={accounts}>
        {(account) => {
          const last =
            account.admin && account.state === "active" && admins === 1;
          return (
            <ListRow id={account.id} textValue={account.name}>
              <div className="wa-row">
                <div>
                  <strong>{account.name}</strong>{" "}
                  <Badge
                    tone={account.state === "active" ? "accent" : "neutral"}
                  >
                    {t(`admin.state.${account.state}`)}
                  </Badge>{" "}
                  {account.admin ? (
                    <Badge tone="neutral">{t("admin.administrator")}</Badge>
                  ) : null}
                  <div className="wa-muted">{account.address}</div>
                  {last ? (
                    <div className="wa-muted">{t("admin.lastAdmin")}</div>
                  ) : null}
                </div>
                {last ? null : (
                  <MenuButton
                    label={t("admin.actions", { name: account.name })}
                    icon={MORE_ICON}
                    items={actionsOf(account, t)}
                    onAction={(id) => apply(id, account)}
                  />
                )}
              </div>
            </ListRow>
          );
        }}
      </List>
    );

  const name = confirm?.account.name ?? "";
  return (
    <Shell page="admin" title={t("admin.title")}>
      <Section title={t("admin.invite")}>
        {props.state === "invite" ? (
          <Notice kind="success">
            {t("admin.invited", { address: "erik@example.org" })}
          </Notice>
        ) : null}
        <form className="wa-form" onSubmit={(e) => e.preventDefault()}>
          <TextField
            label={t("admin.userName")}
            {...(props.state === "invite" ? { defaultValue: "erik" } : {})}
          />
          <TextField
            label={t("admin.address")}
            type="email"
            {...(props.state === "invite"
              ? { defaultValue: "erik@example.org" }
              : {})}
          />
          {props.state === "invite" ? (
            <div className="wa-link">
              <TextField label={t("admin.link")} value={link} />
              <Button
                onPress={() => {
                  void navigator.clipboard
                    .writeText(link)
                    .then(() => setCopied(true));
                }}
              >
                {copied ? t("admin.copied") : t("admin.copy")}
              </Button>
            </div>
          ) : (
            <Button variant="primary" type="submit">
              {t("admin.send")}
            </Button>
          )}
        </form>
      </Section>
      <Section title={t("admin.accounts")}>
        <div className="wa-box">{list}</div>
      </Section>
      <ConfirmDialog
        title={
          confirm?.action === "delete"
            ? t("admin.deleteTitle", { name })
            : confirm?.action === "deactivate"
              ? t("admin.deactivateTitle", { name })
              : t("admin.revokeTitle", { name })
        }
        {...(confirm?.action === "delete"
          ? { lost: t("admin.deleteLost"), destructive: true }
          : confirm?.action === "deactivate"
            ? { lost: t("admin.deactivateLost") }
            : {})}
        confirmLabel={
          confirm?.action === "delete"
            ? t("admin.delete")
            : confirm?.action === "deactivate"
              ? t("admin.deactivate")
              : t("admin.revoke")
        }
        isOpen={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        onConfirm={confirmed}
      />
    </Shell>
  );
}

export const views: readonly DraftView[] = [
  {
    id: "web-my-account",
    name: "My account",
    surface: "web",
    states: [
      "default",
      "contact-pending",
      "second-factor-setup",
      "second-factor-on",
      "second-factor-replace",
      "recovery-code",
      "error",
    ],
    render: (state) => <MyAccount key={state} state={state} />,
  },
  {
    id: "web-my-devices",
    name: "My devices",
    surface: "web",
    states: ["default", "empty", "busy", "error"],
    render: (state) => <MyDevices key={state} state={state} />,
  },
  {
    id: "web-administration",
    name: "Administration",
    surface: "web",
    states: ["default", "invite", "several-admins", "busy", "error"],
    render: (state) => <Administration key={state} state={state} />,
  },
];
