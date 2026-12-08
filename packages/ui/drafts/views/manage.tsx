import "./manage.css";
import { useState, type ReactElement, type ReactNode } from "react";
import {
  Label,
  TextArea,
  TextField as RacTextField,
} from "react-aria-components";
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  LanguageSelect,
  List,
  ListRow,
  Notice,
  PasswordField,
  SelectField,
  Switch,
  Tabs,
  TextField,
  Toolbar,
} from "../../src/blocks/index.js";
import { useI18n } from "../../src/i18n/index.js";
import type { DraftView } from "../registry.js";
import { useDraftTexts } from "../texts.js";
import * as sample from "./manage.sample.js";
import * as texts from "./manage.texts.js";

// Drafts of the management views of the app: Mailboxes, Signatures, Keys,
// Devices and Settings. They share a navigation pane on the left; picking an
// entry there opens that draft.

type T = (key: string, options?: Record<string, unknown>) => string;

const SECTIONS = [
  "mailboxes",
  "signatures",
  "keys",
  "devices",
  "settings",
] as const;
type Section = (typeof SECTIONS)[number];

function useTexts(): T {
  return useDraftTexts("manage", texts);
}

/** Date and time of the sample data in the interface language. */
function useDate(): (iso: string, withTime?: boolean) => string {
  const { language } = useI18n("blocks");
  const locale = language === "de" ? "de-DE" : "en-US";
  return (iso, withTime = false) =>
    new Date(iso).toLocaleString(locale, {
      dateStyle: "medium",
      ...(withTime ? { timeStyle: "short" } : {}),
    });
}

function Shell(props: { section: Section; children: ReactNode }): ReactElement {
  const t = useTexts();
  const items = SECTIONS.map((id) => ({ id, label: t(`nav.${id}`) }));
  return (
    <div className="manage">
      <nav className="manage-nav" aria-label={t("nav.label")}>
        <List
          aria-label={t("nav.label")}
          items={items}
          selectedId={props.section}
          onSelect={(id) => {
            window.location.hash = `app-${id}/default`;
          }}
        >
          {(item) => (
            <ListRow id={item.id} textValue={item.label}>
              {item.label}
            </ListRow>
          )}
        </List>
      </nav>
      <main className="manage-main">{props.children}</main>
    </div>
  );
}

/** A list pane and a detail pane side by side. */
function Split(props: {
  title: string;
  action: ReactNode;
  list: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="manage-split">
      <section className="manage-list" aria-label={props.title}>
        <header className="manage-header">
          <h1>{props.title}</h1>
          {props.action}
        </header>
        {props.list}
      </section>
      <section className="manage-detail">{props.children}</section>
    </div>
  );
}

function Removal(props: {
  label: string;
  title: string;
  lost: string;
}): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="destructive" onPress={() => setOpen(true)}>
        {props.label}
      </Button>
      <ConfirmDialog
        title={props.title}
        lost={props.lost}
        confirmLabel={props.label}
        destructive
        isOpen={open}
        onOpenChange={setOpen}
        onConfirm={() => undefined}
      />
    </>
  );
}

// ---- Mailboxes ------------------------------------------------------------

function ServerFields(props: {
  legend: string;
  server: { host: string; port: string; security: sample.Security } | null;
}): ReactElement {
  const t = useTexts();
  const [security, setSecurity] = useState<sample.Security>(
    props.server?.security ?? "tls",
  );
  return (
    <fieldset className="manage-fieldset">
      <legend>{props.legend}</legend>
      <div className="manage-server">
        <TextField
          label={t("mailboxes.host")}
          defaultValue={props.server?.host ?? ""}
        />
        <TextField
          label={t("mailboxes.port")}
          defaultValue={props.server?.port ?? ""}
        />
        <SelectField<sample.Security>
          label={t("mailboxes.security")}
          items={[
            { id: "tls", label: t("mailboxes.securityTls") },
            { id: "starttls", label: t("mailboxes.securityStarttls") },
            { id: "none", label: t("mailboxes.securityNone") },
          ]}
          value={security}
          onChange={setSecurity}
        />
      </div>
    </fieldset>
  );
}

function MailboxForm(props: {
  mailbox: sample.SampleMailbox | null;
  busy: boolean;
  error: boolean;
}): ReactElement {
  const t = useTexts();
  const { mailbox } = props;
  const [sync, setSync] = useState(mailbox?.syncPassword ?? true);
  const [signature, setSignature] = useState(mailbox?.signatureId ?? "none");
  return (
    <form className="manage-form" onSubmit={(event) => event.preventDefault()}>
      <h2>
        {t(mailbox === null ? "mailboxes.addTitle" : "mailboxes.editTitle")}
      </h2>
      {props.error ? (
        <Notice kind="error" title={t("mailboxes.errorTitle")}>
          {t("mailboxes.errorText")}
        </Notice>
      ) : null}
      <div className="manage-pair">
        <TextField
          label={t("mailboxes.name")}
          defaultValue={mailbox?.name ?? ""}
        />
        <TextField
          label={t("mailboxes.displayName")}
          defaultValue={mailbox?.displayName ?? ""}
        />
      </div>
      <TextField
        label={t("mailboxes.address")}
        type="email"
        defaultValue={mailbox?.address ?? ""}
      />
      <div className="manage-pair">
        <TextField
          label={t("mailboxes.username")}
          defaultValue={mailbox?.username ?? ""}
          {...(props.error ? { errorMessage: t("mailboxes.errorTitle") } : {})}
        />
        <PasswordField
          label={t("mailboxes.password")}
          defaultValue={mailbox === null ? "" : "sample-password"}
        />
      </div>
      <Switch isSelected={sync} onChange={setSync}>
        {t("mailboxes.syncPassword")}
      </Switch>
      <p className="manage-help">
        {t(sync ? "mailboxes.syncPasswordOn" : "mailboxes.syncPasswordOff")}
      </p>
      <ServerFields
        legend={t("mailboxes.incoming")}
        server={mailbox?.imap ?? null}
      />
      <ServerFields
        legend={t("mailboxes.outgoing")}
        server={mailbox?.smtp ?? null}
      />
      <SelectField
        label={t("mailboxes.signature")}
        items={[
          { id: "none", label: t("mailboxes.noSignature") },
          ...sample.signatures.map((s) => ({ id: s.id, label: s.name })),
        ]}
        value={signature}
        onChange={setSignature}
      />
      <div className="manage-actions">
        <Button variant="primary" type="submit" isPending={props.busy}>
          {t("mailboxes.save")}
        </Button>
        {props.busy ? (
          <span className="manage-help" role="status">
            {t("mailboxes.checking")}
          </span>
        ) : null}
        {mailbox !== null ? (
          <Removal
            label={t("mailboxes.remove")}
            title={t("mailboxes.removeTitle")}
            lost={t("mailboxes.removeLost")}
          />
        ) : null}
      </div>
    </form>
  );
}

function Mailboxes(props: { state: string }): ReactElement {
  const t = useTexts();
  const adding = props.state === "add";
  const [selected, setSelected] = useState(sample.mailboxes[0]?.id ?? "");
  const add = (
    <Button onPress={() => (window.location.hash = "app-mailboxes/add")}>
      {t("mailboxes.add")}
    </Button>
  );
  if (props.state === "empty") {
    return (
      <Shell section="mailboxes">
        <EmptyState title={t("mailboxes.emptyTitle")} action={add}>
          <p>{t("mailboxes.emptyText")}</p>
        </EmptyState>
      </Shell>
    );
  }
  const mailbox = adding
    ? null
    : (sample.mailboxes.find((m) => m.id === selected) ?? null);
  return (
    <Shell section="mailboxes">
      <Split
        title={t("mailboxes.list")}
        action={add}
        list={
          <List
            aria-label={t("mailboxes.list")}
            items={sample.mailboxes}
            selectedId={adding ? null : selected}
            onSelect={setSelected}
          >
            {(m) => (
              <ListRow id={m.id} textValue={m.name}>
                <span className="manage-row-title">{m.name}</span>
                <span className="manage-muted">{m.address}</span>
                <span className="manage-muted">
                  {t("mailboxes.folders", { count: m.folders })}
                </span>
              </ListRow>
            )}
          </List>
        }
      >
        <MailboxForm
          key={mailbox?.id ?? "new"}
          mailbox={mailbox}
          busy={props.state === "busy"}
          error={props.state === "error"}
        />
      </Split>
    </Shell>
  );
}

// ---- Signatures -----------------------------------------------------------

function Signatures(props: { state: string }): ReactElement {
  const t = useTexts();
  const [selected, setSelected] = useState(sample.signatures[0]?.id ?? "");
  const add = <Button>{t("signatures.add")}</Button>;
  if (props.state === "empty") {
    return (
      <Shell section="signatures">
        <EmptyState title={t("signatures.emptyTitle")} action={add}>
          <p>{t("signatures.emptyText")}</p>
        </EmptyState>
      </Shell>
    );
  }
  const signature = sample.signatures.find((s) => s.id === selected);
  const users = sample.mailboxes.filter((m) => m.signatureId === selected);
  return (
    <Shell section="signatures">
      <Split
        title={t("signatures.list")}
        action={add}
        list={
          <List
            aria-label={t("signatures.list")}
            items={sample.signatures}
            selectedId={selected}
            onSelect={setSelected}
          >
            {(s) => (
              <ListRow id={s.id} textValue={s.name}>
                <span className="manage-row-title">{s.name}</span>
                <span className="manage-muted">{s.text.split("\n")[0]}</span>
              </ListRow>
            )}
          </List>
        }
      >
        {signature !== undefined ? (
          <form
            className="manage-form"
            key={signature.id}
            onSubmit={(event) => event.preventDefault()}
          >
            <TextField
              label={t("signatures.name")}
              defaultValue={signature.name}
            />
            <RacTextField className="tm-field" defaultValue={signature.text}>
              <Label className="tm-field-label">{t("signatures.text")}</Label>
              <TextArea className="tm-input manage-editor" rows={6} />
            </RacTextField>
            <div className="manage-used">
              <span className="manage-muted">{t("signatures.usedBy")}</span>
              {users.length > 0 ? (
                users.map((m) => <Badge key={m.id}>{m.name}</Badge>)
              ) : (
                <span>{t("signatures.unused")}</span>
              )}
            </div>
            <div className="manage-actions">
              <Button variant="primary" type="submit">
                {t("signatures.save")}
              </Button>
              <Removal
                label={t("signatures.delete")}
                title={t("signatures.deleteTitle")}
                lost={t("signatures.deleteLost")}
              />
            </div>
          </form>
        ) : null}
      </Split>
    </Shell>
  );
}

// ---- Keys -----------------------------------------------------------------

function KindBadge(props: { kind: "pgp" | "smime" }): ReactElement {
  const t = useTexts();
  return (
    <Badge tone="neutral">
      {t(props.kind === "pgp" ? "keys.kindPgp" : "keys.kindSmime")}
    </Badge>
  );
}

function OwnKeys(props: { empty: boolean }): ReactElement {
  const t = useTexts();
  const date = useDate();
  return (
    <div className="manage-tab">
      <Toolbar aria-label={t("keys.own")}>
        <Button
          variant="primary"
          onPress={() => (window.location.hash = "app-keys/generate")}
        >
          {t("keys.generate")}
        </Button>
        <Button>{t("keys.importPgp")}</Button>
        <Button>{t("keys.importSmime")}</Button>
      </Toolbar>
      <List
        aria-label={t("keys.own")}
        items={props.empty ? [] : sample.ownKeys}
        selectedId={null}
        renderEmpty={() => (
          <EmptyState title={t("keys.ownEmptyTitle")}>
            <p>{t("keys.ownEmptyText")}</p>
          </EmptyState>
        )}
      >
        {(key) => (
          <ListRow id={key.id} textValue={key.addresses.join(", ")}>
            <span className="manage-row-title">
              <KindBadge kind={key.kind} /> {key.addresses.join(", ")}
            </span>
            <span className="manage-muted manage-fingerprint">
              {t("keys.fingerprint")}: {key.fingerprint}
            </span>
            <span className="manage-muted">
              {key.expires === null
                ? t("keys.noExpiry")
                : t("keys.expires", { date: date(key.expires) })}
            </span>
          </ListRow>
        )}
      </List>
    </div>
  );
}

function RecipientKeys(props: { empty: boolean }): ReactElement {
  const t = useTexts();
  const [selected, setSelected] = useState(sample.peerKeys[1]?.id ?? "");
  const [trust, setTrust] = useState(
    Object.fromEntries(sample.peerKeys.map((k) => [k.id, k.trust])),
  );
  const key = props.empty
    ? undefined
    : sample.peerKeys.find((k) => k.id === selected);
  const trustLabel = (value: string | undefined) =>
    t(
      `keys.trust${value === "trusted" ? "Trusted" : value === "rejected" ? "Rejected" : "Unknown"}`,
    );
  return (
    <div className="manage-tab">
      <Toolbar aria-label={t("keys.recipients")}>
        <Button>{t("keys.importPgp")}</Button>
        <Button>{t("keys.importSmime")}</Button>
      </Toolbar>
      <div className="manage-keys">
        <List
          aria-label={t("keys.recipients")}
          items={props.empty ? [] : sample.peerKeys}
          selectedId={selected}
          onSelect={setSelected}
          renderEmpty={() => (
            <EmptyState title={t("keys.recipientsEmptyTitle")}>
              <p>{t("keys.recipientsEmptyText")}</p>
            </EmptyState>
          )}
        >
          {(k) => (
            <ListRow id={k.id} textValue={k.address}>
              <span className="manage-row-title">
                <KindBadge kind={k.kind} /> {k.address}
              </span>
              <span className="manage-muted">
                {trustLabel(trust[k.id])} ·{" "}
                {t(
                  k.source === "mail" ? "keys.sourceMail" : "keys.sourceImport",
                )}
              </span>
            </ListRow>
          )}
        </List>
        {key !== undefined ? (
          <div className="manage-form" key={key.id}>
            <h2>{key.address}</h2>
            <p className="manage-muted manage-fingerprint">
              {t("keys.fingerprint")}: {key.fingerprint}
            </p>
            <SelectField
              label={t("keys.trust")}
              items={(["unknown", "trusted", "rejected"] as const).map(
                (id) => ({
                  id,
                  label: trustLabel(id),
                }),
              )}
              value={trust[key.id] ?? "unknown"}
              onChange={(value) => setTrust({ ...trust, [key.id]: value })}
            />
            <p className="manage-help">{t("keys.trustHelp")}</p>
            <div className="manage-actions">
              <Removal
                label={t("keys.remove")}
                title={t("keys.removeTitle")}
                lost={t("keys.removeLost", { address: key.address })}
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Keys(props: { state: string }): ReactElement {
  const t = useTexts();
  const [tab, setTab] = useState(
    props.state === "recipient-keys" ? "recipients" : "own",
  );
  const [generating, setGenerating] = useState(props.state === "generate");
  const [address, setAddress] = useState(sample.mailboxes[0]?.address ?? "");
  const empty = props.state === "empty";
  return (
    <Shell section="keys">
      <div className="manage-page">
        <h1>{t("nav.keys")}</h1>
        <Tabs
          aria-label={t("keys.tabsLabel")}
          selectedId={tab}
          onSelect={setTab}
          tabs={[
            {
              id: "own",
              label: t("keys.own"),
              content: <OwnKeys empty={empty} />,
            },
            {
              id: "recipients",
              label: t("keys.recipients"),
              content: <RecipientKeys empty={empty} />,
            },
          ]}
        />
      </div>
      <Dialog
        title={t("keys.generateTitle")}
        isOpen={generating}
        onOpenChange={setGenerating}
        actions={
          <Button variant="primary" onPress={() => setGenerating(false)}>
            {t("keys.generateButton")}
          </Button>
        }
      >
        <SelectField
          label={t("keys.generateFor")}
          items={sample.mailboxes.map((m) => ({
            id: m.address,
            label: m.address,
          }))}
          value={address}
          onChange={setAddress}
        />
        <p className="manage-help">{t("keys.generateText")}</p>
      </Dialog>
    </Shell>
  );
}

// ---- Devices --------------------------------------------------------------

function Devices(props: { state: string }): ReactElement {
  const t = useTexts();
  const date = useDate();
  const offline = props.state === "offline";
  const [removing, setRemoving] = useState<string | null>(
    props.state === "remove" ? (sample.devices[1]?.id ?? null) : null,
  );
  const [signingOut, setSigningOut] = useState(props.state === "sign-out");
  const target = sample.devices.find((d) => d.id === removing);
  return (
    <Shell section="devices">
      <div className="manage-page">
        <h1>{t("devices.list")}</h1>
        <p className="manage-help">{t("devices.intro")}</p>
        {offline ? (
          <Notice kind="warning" title={t("devices.offlineTitle")}>
            {t("devices.offlineText")}
          </Notice>
        ) : null}
        <List
          aria-label={t("devices.list")}
          items={sample.devices}
          selectedId={null}
        >
          {(d) => (
            <ListRow id={d.id} textValue={d.name}>
              <div className="manage-device">
                <div className="manage-device-text">
                  <span className="manage-row-title">
                    {d.name}{" "}
                    {d.current ? (
                      <Badge>{t("devices.thisDevice")}</Badge>
                    ) : null}
                  </span>
                  <span className="manage-muted">
                    {t("devices.kindApp", { system: d.system })}
                  </span>
                  <span className="manage-muted">
                    {t("devices.firstSignIn", { date: date(d.firstSignIn) })} ·{" "}
                    {t("devices.lastContact", {
                      date: date(d.lastContact, true),
                    })}
                  </span>
                </div>
                {d.current ? (
                  <Button
                    variant="destructive"
                    onPress={() => setSigningOut(true)}
                  >
                    {t("devices.signOut")}
                  </Button>
                ) : (
                  <Button
                    variant="destructive"
                    isDisabled={offline}
                    onPress={() => setRemoving(d.id)}
                  >
                    {t("devices.remove")}
                  </Button>
                )}
              </div>
            </ListRow>
          )}
        </List>
      </div>
      <ConfirmDialog
        title={t("devices.removeTitle", { name: target?.name ?? "" })}
        lost={t("devices.removeLost")}
        confirmLabel={t("devices.remove")}
        destructive
        isOpen={target !== undefined}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        onConfirm={() => undefined}
      />
      <ConfirmDialog
        title={t("devices.signOutTitle")}
        lost={t("devices.signOutLost")}
        confirmLabel={t("devices.signOut")}
        destructive
        isOpen={signingOut}
        onOpenChange={setSigningOut}
        onConfirm={() => undefined}
      />
    </Shell>
  );
}

// ---- Settings -------------------------------------------------------------

function Settings(): ReactElement {
  const t = useTexts();
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [remote, setRemote] = useState<"ask" | "always">("ask");
  const [content, setContent] = useState<"auto" | "light" | "dark">("auto");
  const [notify, setNotify] = useState(true);
  return (
    <Shell section="settings">
      <div className="manage-page manage-form">
        <h1>{t("settings.title")}</h1>
        <p className="manage-help">{t("settings.synced")}</p>
        <fieldset className="manage-fieldset">
          <legend>{t("settings.appearance")}</legend>
          <LanguageSelect />
          <SelectField
            label={t("settings.theme")}
            items={[
              { id: "system", label: t("settings.themeSystem") },
              { id: "light", label: t("settings.themeLight") },
              { id: "dark", label: t("settings.themeDark") },
            ]}
            value={theme}
            onChange={setTheme}
          />
        </fieldset>
        <fieldset className="manage-fieldset">
          <legend>{t("settings.mail")}</legend>
          <SelectField
            label={t("settings.remoteContent")}
            items={[
              { id: "ask", label: t("settings.remoteAsk") },
              { id: "always", label: t("settings.remoteAlways") },
            ]}
            value={remote}
            onChange={setRemote}
          />
          <p className="manage-help">{t("settings.remoteHelp")}</p>
          <SelectField
            label={t("settings.mailContent")}
            items={[
              { id: "auto", label: t("settings.mailContentAuto") },
              { id: "light", label: t("settings.mailContentLight") },
              { id: "dark", label: t("settings.mailContentDark") },
            ]}
            value={content}
            onChange={setContent}
          />
          <p className="manage-help">{t("settings.mailContentHelp")}</p>
          <Switch isSelected={notify} onChange={setNotify}>
            {t("settings.notifications")}
          </Switch>
        </fieldset>
      </div>
    </Shell>
  );
}

export const views: readonly DraftView[] = [
  {
    id: "app-mailboxes",
    name: "Mailboxes",
    surface: "app",
    states: ["default", "empty", "add", "busy", "error"],
    render: (state) => <Mailboxes state={state} />,
  },
  {
    id: "app-signatures",
    name: "Signatures",
    surface: "app",
    states: ["default", "empty"],
    render: (state) => <Signatures state={state} />,
  },
  {
    id: "app-keys",
    name: "Keys",
    surface: "app",
    states: ["default", "recipient-keys", "empty", "generate"],
    render: (state) => <Keys state={state} />,
  },
  {
    id: "app-devices",
    name: "Devices",
    surface: "app",
    states: ["default", "remove", "sign-out", "offline"],
    render: (state) => <Devices state={state} />,
  },
  {
    id: "app-settings",
    name: "Settings",
    surface: "app",
    states: ["default"],
    render: () => <Settings />,
  },
];
