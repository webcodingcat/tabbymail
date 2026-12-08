import "./mail.css";
import { useState, useSyncExternalStore, type ReactElement } from "react";
import {
  Badge,
  BusyIndicator,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  List,
  ListRow,
  MenuButton,
  MoonIcon,
  Notice,
  SelectField,
  SunIcon,
  Switch,
  TextField,
  Toolbar,
  Tree,
  type TreeNode,
} from "../../src/blocks/index.js";
import { useI18n } from "../../src/i18n/index.js";
import type { DraftView } from "../registry.js";
import { useDraftTexts } from "../texts.js";
import {
  MAILBOXES,
  SAMPLES,
  type Recipient,
  type Sample,
  type SampleMessage,
} from "./mail.sample.js";
import * as texts from "./mail.texts.js";

type T = ReturnType<typeof useDraftTexts>;

function useMailDraft(): { t: T; sample: Sample } {
  const { language } = useI18n("blocks");
  return { t: useDraftTexts("mail", texts), sample: SAMPLES[language] };
}

const ICONS = {
  write: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4",
  reply: "M10 8L5 12l5 4M5 12h9a5 5 0 0 1 5 5v1",
  replyAll: "M8 8l-4 4 4 4M13 8l-4 4 4 4M9 12h6a5 5 0 0 1 5 5v1",
  forward: "M14 8l5 4-5 4M19 12h-9a5 5 0 0 0-5 5v1",
  trash: "M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12",
  more: "M6 12h.01M12 12h.01M18 12h.01",
  clip: "M20 11l-8 8a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
  unlock: "M7 11V8a5 5 0 0 1 9.5-2M5 11h14v10H5z",
  seal: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4",
  close: "M6 6l12 12M18 6L6 18",
  bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z",
  italic: "M10 5h8M6 19h8M14 5l-4 14",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
};

function Icon(props: { name: keyof typeof ICONS }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[props.name]} />
    </svg>
  );
}

const FOLDERS = [
  "inbox",
  "drafts",
  "sent",
  "archive",
  "junk",
  "trash",
] as const;

function folderTree(t: T, sample: Sample): TreeNode[] {
  return MAILBOXES.map((address, index) => ({
    id: `mb${index}`,
    label: address,
    children: [
      ...FOLDERS.map((folder) => ({
        id: `mb${index}/${folder}`,
        label: t(`folder.${folder}`),
        ...(folder === "inbox" ? { badge: index === 0 ? "2" : "1" } : {}),
      })),
      ...(index === 0
        ? [{ id: "mb0/projects", label: sample.customFolder }]
        : []),
    ],
  }));
}

function FolderPane(props: { selectedId: string | null }): ReactElement {
  const { t, sample } = useMailDraft();
  const [selectedId, setSelectedId] = useState(props.selectedId);
  return (
    <nav className="mail-folders" aria-label={t("folders")}>
      <div className="mail-folders-top">
        <Button variant="primary">
          <Icon name="write" />
          {t("newMail")}
        </Button>
      </div>
      <Tree
        aria-label={t("folders")}
        items={folderTree(t, sample)}
        selectedId={selectedId}
        onSelect={setSelectedId}
        defaultExpandedIds={MAILBOXES.map((_, index) => `mb${index}`)}
      />
    </nav>
  );
}

function MessageRow(props: { message: SampleMessage }): ReactElement {
  const { t } = useMailDraft();
  const m = props.message;
  return (
    <ListRow id={m.id} textValue={`${m.fromName}, ${m.subject}`}>
      <div
        className="mail-row"
        data-unread={m.unread === true ? "" : undefined}
      >
        <div className="mail-row-top">
          {m.unread === true ? (
            <span
              className="mail-unread-dot"
              role="img"
              aria-label={t("list.unread")}
            />
          ) : null}
          <span className="mail-row-from">{m.fromName}</span>
          <span className="mail-row-date">{m.date}</span>
        </div>
        <div className="mail-row-subject">
          <span>{m.subject}</span>
          {m.encrypted === true ? (
            <span
              role="img"
              aria-label={t("list.encrypted")}
              title={t("list.encrypted")}
            >
              <Icon name="lock" />
            </span>
          ) : null}
          {m.attachments !== undefined ? (
            <span
              role="img"
              aria-label={t("list.attachment")}
              title={t("list.attachment")}
            >
              <Icon name="clip" />
            </span>
          ) : null}
        </div>
        <p className="mail-row-preview">{m.preview}</p>
        {m.folder !== undefined ? (
          <Badge tone="neutral">{m.folder}</Badge>
        ) : null}
      </div>
    </ListRow>
  );
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribeTheme(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

/** The app is dark when the bar says dark, or says system and the system is dark. */
function isAppDark(): boolean {
  const theme = document.documentElement.dataset.theme;
  if (theme !== undefined) return theme === "dark";
  return window.matchMedia(DARK_QUERY).matches;
}

/** Colours that turn a mail dark; image placeholders keep their own. */
const DARK_CONTENT =
  "body{color:#ecebe8;background:#211f1d}" +
  "body *:not(.remote){color:inherit!important;background-color:transparent!important;border-color:#35322e!important}" +
  "a{color:#7daaf5!important}";

/** HTML mail in its own sandboxed frame: no scripts, nothing from the network until allowed. */
function MailFrame(props: {
  body: string;
  allowRemote: boolean;
  dark: boolean;
}): ReactElement {
  const { t } = useMailDraft();
  const adapted = props.dark;
  const images = props.allowRemote
    ? ".remote{background:linear-gradient(135deg,#d9c3a0,#7d6a55);color:#fff}"
    : ".remote{background:#ece9e4;color:#a29d95}";
  const doc = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<style>body{margin:0;padding:16px 24px;font:14px/1.5 system-ui,sans-serif;color:#1f1d1a;background:#fff}
.remote{display:grid;place-items:center;font:600 20px system-ui}${images}${adapted ? DARK_CONTENT : ""}</style>
</head><body>${props.body}</body></html>`;
  return (
    <iframe
      className="mail-frame"
      data-adapted={adapted ? "dark" : undefined}
      title={t("reading.content")}
      sandbox=""
      srcDoc={doc}
    />
  );
}

function Security(props: { message: SampleMessage }): ReactElement | null {
  const { t } = useMailDraft();
  const { signature, encrypted } = props.message;
  if (signature?.valid === false) {
    return (
      <Notice kind="warning" title={t("security.signedInvalid")}>
        {t("security.signedInvalidText", {
          address: props.message.fromAddress,
        })}
      </Notice>
    );
  }
  if (signature === undefined && encrypted !== true) return null;
  return (
    <p className="mail-security">
      {signature !== undefined ? (
        <span className="mail-security-ok">
          <Icon name="seal" />
          {t("security.signedValid", {
            name: props.message.fromName,
            method: signature.method,
          })}
        </span>
      ) : null}
      <Badge tone={encrypted === true ? "accent" : "neutral"}>
        {encrypted === true
          ? t("security.encrypted")
          : t("security.notEncrypted")}
      </Badge>
    </p>
  );
}

/** Setting mailContentTheme: follow the app's mode, or light (as sent) or dark (adapted). */
type MailContentTheme = "auto" | "light" | "dark";

function ReadingPane(props: {
  message: SampleMessage | undefined;
  contentTheme: MailContentTheme;
  onContentThemeChange: (theme: MailContentTheme) => void;
}): ReactElement {
  const { t } = useMailDraft();
  const [allowRemote, setAllowRemote] = useState(false);
  const appDark = useSyncExternalStore(subscribeTheme, isAppDark);
  const dark =
    props.contentTheme === "auto" ? appDark : props.contentTheme === "dark";
  const m = props.message;
  if (m === undefined) {
    return (
      <section className="mail-reading" aria-label={t("reading.label")}>
        <EmptyState title={t("reading.noneTitle")}>
          {t("reading.noneText")}
        </EmptyState>
      </section>
    );
  }
  return (
    <section className="mail-reading" aria-label={t("reading.label")}>
      <Toolbar aria-label={t("reading.actions")}>
        <IconButton label={t("reading.reply")} icon={<Icon name="reply" />} />
        <IconButton
          label={t("reading.replyAll")}
          icon={<Icon name="replyAll" />}
        />
        <IconButton
          label={t("reading.forward")}
          icon={<Icon name="forward" />}
        />
        <IconButton label={t("reading.delete")} icon={<Icon name="trash" />} />
        <MenuButton
          label={t("reading.more")}
          icon={<Icon name="more" />}
          items={[
            { id: "unread", label: t("reading.markUnread") },
            { id: "move", label: t("reading.moveTo") },
            { id: "source", label: t("reading.showSource") },
          ]}
          onAction={() => undefined}
        />
      </Toolbar>
      <header className="mail-head">
        <h2>{m.subject}</h2>
        <dl>
          <dt>{t("reading.from")}</dt>
          <dd>
            {m.fromName} &lt;{m.fromAddress}&gt;
          </dd>
          <dt>{t("reading.to")}</dt>
          <dd>{m.to}</dd>
          <dt>{t("reading.date")}</dt>
          <dd>{m.date}</dd>
        </dl>
        <Security message={m} />
        {m.remoteImages === true && !allowRemote ? (
          <Notice
            kind="info"
            title={t("remote.title")}
            action={
              <Button onPress={() => setAllowRemote(true)}>
                {t("remote.load")}
              </Button>
            }
          >
            {t("remote.text")}
          </Notice>
        ) : null}
        {m.attachments !== undefined ? (
          <div
            className="mail-attachments"
            role="group"
            aria-label={t("reading.attachments")}
          >
            {m.attachments.map((a) => (
              <MenuButton
                key={a.name}
                label={`${a.name} (${a.size})`}
                items={[
                  { id: "open", label: t("reading.open") },
                  { id: "save", label: t("reading.save") },
                ]}
                onAction={() => undefined}
              />
            ))}
          </div>
        ) : null}
        <Switch
          isSelected={dark}
          onChange={(on) => props.onContentThemeChange(on ? "dark" : "light")}
          offIcon={<SunIcon />}
          onIcon={<MoonIcon />}
          hideLabel
        >
          {t("reading.contentDark")}
        </Switch>
      </header>
      <MailFrame body={m.body} allowRemote={allowRemote} dark={dark} />
    </section>
  );
}

/** The three columns of the main window: folders, message list, reading pane. */
function MailWindow(props: {
  state: string;
  folderId: string | null;
  query: string;
  messages: readonly SampleMessage[] | "busy";
  header: string;
  listLabel: string;
  empty: { title: string; text: string };
  selectedId: string | null;
}): ReactElement {
  const { t } = useMailDraft();
  const [selectedId, setSelectedId] = useState(props.selectedId);
  // The mail content choice holds while moving between mails (setting mailContentTheme).
  const [contentTheme, setContentTheme] = useState<MailContentTheme>("auto");
  const messages = props.messages === "busy" ? [] : props.messages;
  const selected = messages.find((m) => m.id === selectedId);
  return (
    <div className="mail-window">
      {props.state === "error" ? (
        <Notice
          kind="error"
          banner
          title={t("offline.title", { address: MAILBOXES[0] })}
          action={<Button>{t("offline.retry")}</Button>}
        >
          {t("offline.text")}
        </Notice>
      ) : null}
      <div className="mail-columns">
        <FolderPane selectedId={props.folderId} />
        <section className="mail-list" aria-label={props.listLabel}>
          <div className="mail-list-head">
            <TextField label={t("search")} defaultValue={props.query} />
            <p className="mail-list-title">{props.header}</p>
          </div>
          {props.messages === "busy" ? (
            <div className="mail-list-busy">
              <BusyIndicator label={t("list.loading")} />
              <span>{t("list.loading")}</span>
            </div>
          ) : (
            <List
              aria-label={props.listLabel}
              items={messages}
              selectedId={selectedId}
              onSelect={setSelectedId}
              renderEmpty={() => (
                <EmptyState title={props.empty.title}>
                  {props.empty.text}
                </EmptyState>
              )}
            >
              {(m) => <MessageRow message={m} />}
            </List>
          )}
        </section>
        <ReadingPane
          key={selected?.id ?? "none"}
          message={selected}
          contentTheme={contentTheme}
          onContentThemeChange={setContentTheme}
        />
      </div>
    </div>
  );
}

const MAIL_SELECTION: Readonly<Record<string, string>> = {
  default: "m1",
  "remote-content": "m2",
  "bad-signature": "m4",
  error: "m1",
};

function Mail(props: { state: string }): ReactElement {
  const { t, sample } = useMailDraft();
  const { state } = props;
  const messages = state === "empty" ? [] : sample.messages;
  return (
    <MailWindow
      state={state}
      folderId={state === "empty" ? "mb0/archive" : "mb0/inbox"}
      query=""
      messages={state === "busy" ? "busy" : messages}
      header={`${t(state === "empty" ? "folder.archive" : "folder.inbox")} · ${t("list.count", { count: messages.length })}`}
      listLabel={t("list.label")}
      empty={{ title: t("list.emptyTitle"), text: t("list.emptyText") }}
      selectedId={MAIL_SELECTION[state] ?? null}
    />
  );
}

function SearchResults(props: { state: string }): ReactElement {
  const { t, sample } = useMailDraft();
  const none = props.state === "none";
  const query = none ? sample.noneQuery : sample.query;
  const results = none ? [] : sample.results;
  return (
    <MailWindow
      state={props.state}
      folderId={null}
      query={query}
      messages={results}
      header={t("results.count", { count: results.length, query })}
      listLabel={t("results.label")}
      empty={{
        title: t("results.noneTitle", { query }),
        text: t("results.noneText"),
      }}
      selectedId={none ? null : "m5"}
    />
  );
}

function RecipientField(props: {
  label: string;
  recipients: readonly Recipient[];
}): ReactElement {
  const { t } = useMailDraft();
  const [recipients, setRecipients] = useState(props.recipients);
  return (
    <div className="mail-recipients" role="group" aria-label={props.label}>
      <span className="mail-field-label" aria-hidden="true">
        {props.label}
      </span>
      {recipients.map((r) => (
        <span
          key={r.address}
          className="mail-recipient"
          data-key={r.hasKey ? "yes" : "no"}
        >
          <span
            role="img"
            aria-label={t(r.hasKey ? "compose.hasKey" : "compose.noKey")}
            title={t(r.hasKey ? "compose.hasKey" : "compose.noKey")}
          >
            <Icon name={r.hasKey ? "lock" : "unlock"} />
          </span>
          <span title={r.address}>{r.name}</span>
          <IconButton
            label={t("compose.removeRecipient", { name: r.name })}
            icon={<Icon name="close" />}
            onPress={() => setRecipients((list) => list.filter((x) => x !== r))}
          />
        </span>
      ))}
      <input
        className="mail-recipient-input"
        aria-label={`${props.label}: ${t("compose.addRecipient")}`}
      />
    </div>
  );
}

function Compose(props: { state: string }): ReactElement {
  const { t, sample } = useMailDraft();
  const c = sample.compose;
  const to = props.state === "no-key" ? c.to : c.to.filter((r) => r.hasKey);
  const missing = to.find((r) => !r.hasKey);
  const [sign, setSign] = useState(true);
  const [encrypt, setEncrypt] = useState(true);
  const [method, setMethod] = useState<"pgp" | "smime">("pgp");
  const [signature, setSignature] = useState("0");
  const [discarding, setDiscarding] = useState(false);
  const signatures = [
    ...c.signatures.map((label, index) => ({ id: String(index), label })),
    { id: "none", label: t("compose.noSignature") },
  ];
  return (
    <div className="mail-compose">
      <Toolbar aria-label={t("compose.window")}>
        <Button variant="primary" isPending={props.state === "sending"}>
          {t("compose.send")}
        </Button>
        <Button>
          <Icon name="clip" />
          {t("compose.attach")}
        </Button>
        <span className="mail-compose-saved">
          {t("compose.draftSaved", { time: c.savedAt })}
        </span>
        <Button variant="destructive" onPress={() => setDiscarding(true)}>
          {t("compose.discard")}
        </Button>
      </Toolbar>
      <ConfirmDialog
        title={t("compose.discardTitle")}
        lost={t("compose.discardLost")}
        confirmLabel={t("compose.discard")}
        destructive
        isOpen={discarding}
        onOpenChange={setDiscarding}
        onConfirm={() => setDiscarding(false)}
      />
      <div className="mail-compose-fields">
        <SelectField
          label={t("compose.from")}
          items={MAILBOXES.map((address) => ({
            id: address,
            label: `Anna Berg <${address}>`,
          }))}
          value={MAILBOXES[0]}
          onChange={() => undefined}
        />
        <RecipientField label={t("compose.to")} recipients={to} />
        <RecipientField label={t("compose.cc")} recipients={c.cc} />
        <TextField label={t("compose.subject")} defaultValue={c.subject} />
      </div>
      <div className="mail-compose-security">
        <Switch isSelected={sign} onChange={setSign}>
          {t("compose.sign")}
        </Switch>
        <Switch isSelected={encrypt} onChange={setEncrypt}>
          {t("compose.encrypt")}
        </Switch>
        <SelectField
          label={t("compose.method")}
          items={[
            { id: "pgp", label: "PGP" },
            { id: "smime", label: "S/MIME" },
          ]}
          value={method}
          onChange={setMethod}
        />
      </div>
      {encrypt && missing !== undefined ? (
        <Notice
          kind="warning"
          title={t("compose.missingKeyTitle")}
          action={<Button>{t("compose.importKey")}</Button>}
        >
          {t("compose.missingKeyText", { address: missing.address })}
        </Notice>
      ) : null}
      {encrypt && sign && missing === undefined ? (
        <Notice kind="success">{t("compose.allEncrypted")}</Notice>
      ) : null}
      <div className="mail-editor">
        <Toolbar aria-label={t("compose.formatting")}>
          <IconButton label={t("compose.bold")} icon={<Icon name="bold" />} />
          <IconButton
            label={t("compose.italic")}
            icon={<Icon name="italic" />}
          />
          <IconButton
            label={t("compose.bulletList")}
            icon={<Icon name="list" />}
          />
          <IconButton label={t("compose.link")} icon={<Icon name="link" />} />
        </Toolbar>
        <div
          className="mail-editor-text"
          role="textbox"
          aria-multiline="true"
          aria-label={t("compose.editor")}
          contentEditable
          suppressContentEditableWarning
        >
          {c.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {signature !== "none" ? (
            <p className="mail-editor-signature">
              --
              {c.signature
                .slice(0, signature === "0" ? undefined : 1)
                .map((line) => (
                  <span key={line}>
                    <br />
                    {line}
                  </span>
                ))}
            </p>
          ) : null}
        </div>
        <div className="mail-editor-foot">
          <div
            className="mail-attachments"
            role="group"
            aria-label={t("compose.attachments")}
          >
            {c.attachments.map((a) => (
              <span key={a.name} className="mail-attachment">
                <Icon name="clip" />
                {a.name} ({a.size})
                <IconButton
                  label={t("compose.removeAttachment", { name: a.name })}
                  icon={<Icon name="close" />}
                />
              </span>
            ))}
          </div>
          <SelectField
            label={t("compose.signature")}
            items={signatures}
            value={signature}
            onChange={setSignature}
          />
        </div>
      </div>
    </div>
  );
}

export const views: readonly DraftView[] = [
  {
    id: "app-mail",
    name: "Mail",
    surface: "app",
    states: [
      "default",
      "remote-content",
      "bad-signature",
      "empty",
      "busy",
      "error",
    ],
    render: (state) => <Mail state={state} />,
  },
  {
    id: "app-compose",
    name: "Compose",
    surface: "app",
    states: ["default", "no-key", "sending"],
    render: (state) => <Compose state={state} />,
  },
  {
    id: "app-search",
    name: "Search results",
    surface: "app",
    states: ["default", "none"],
    render: (state) => <SearchResults state={state} />,
  },
];
