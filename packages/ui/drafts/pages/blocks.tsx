import { useState, type ReactElement } from "react";
import {
  Badge,
  BusyIndicator,
  Button,
  Checkbox,
  ConfirmDialog,
  Dialog,
  EmptyState,
  IconButton,
  LanguageSelect,
  List,
  ListRow,
  MenuButton,
  MoonIcon,
  Notice,
  PasswordField,
  RecoveryCodeDisplay,
  SelectField,
  SunIcon,
  Switch,
  Tabs,
  TextField,
  Toolbar,
  Tree,
  type TreeNode,
} from "../../src/blocks/index.js";
import type { DraftView } from "../registry.js";

// Every building block in its variants and states. Hover and focus show when
// the pointer or the keyboard reaches a block. Sample texts are English; the
// blocks' own texts follow the language.

function Icon(props: { path: string }): ReactElement {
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
      <path d={props.path} />
    </svg>
  );
}

const ICONS = {
  write: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4",
  reply: "M10 8L5 12l5 4M5 12h9a5 5 0 0 1 5 5v1",
  trash: "M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12",
  more: "M6 12h.01M12 12h.01M18 12h.01",
};

const VARIANTS = ["primary", "secondary", "destructive"] as const;

function Buttons(): ReactElement {
  return (
    <>
      <h2>Buttons</h2>
      {VARIANTS.map((variant) => (
        <div key={variant}>
          <h3>{variant}: default, disabled, busy</h3>
          <div className="drafts-row">
            <Button variant={variant}>Save</Button>
            <Button variant={variant} isDisabled>
              Save
            </Button>
            <Button variant={variant} isPending>
              Save
            </Button>
          </div>
        </div>
      ))}
      <h3>Icon only: default, disabled, busy</h3>
      <div className="drafts-row">
        <IconButton label="New mail" icon={<Icon path={ICONS.write} />} />
        <IconButton
          label="New mail"
          icon={<Icon path={ICONS.write} />}
          isDisabled
        />
        <IconButton
          label="New mail"
          icon={<Icon path={ICONS.write} />}
          isPending
        />
      </div>
    </>
  );
}

function Fields(): ReactElement {
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [checked, setChecked] = useState(true);
  const [on, setOn] = useState(true);
  const [dark, setDark] = useState(false);
  return (
    <>
      <h2>Fields</h2>
      <div className="drafts-grid">
        <TextField label="User name" defaultValue="anna" />
        <TextField
          label="Tabbymail server"
          type="url"
          description="The address your administrator gave you."
          isRequired
        />
        <TextField
          label="Contact address"
          type="email"
          defaultValue="anna@example"
          errorMessage="This address is not complete. Check it and try again."
        />
        <TextField label="Display name" defaultValue="Anna Berg" isDisabled />
        <PasswordField label="Password" defaultValue="correct horse" />
        <PasswordField
          label="Password"
          defaultValue="short"
          errorMessage="The password is wrong. Try again."
        />
        <SelectField
          label="Theme"
          items={[
            { id: "system", label: "Like the system" },
            { id: "light", label: "Light" },
            { id: "dark", label: "Dark" },
          ]}
          value={theme}
          onChange={setTheme}
        />
        <SelectField
          label="Theme"
          items={[{ id: "system", label: "Like the system" }]}
          value="system"
          onChange={() => undefined}
          isDisabled
        />
        <LanguageSelect />
      </div>
      <h3>Checkbox and switch: on, off, disabled</h3>
      <div className="drafts-row">
        <Checkbox isSelected={checked} onChange={setChecked}>
          I have stored the recovery code
        </Checkbox>
        <Checkbox>Remember this computer</Checkbox>
        <Checkbox isDisabled>Disabled</Checkbox>
      </div>
      <div className="drafts-row">
        <Switch isSelected={on} onChange={setOn}>
          Sync the password
        </Switch>
        <Switch>Notifications</Switch>
        <Switch isDisabled>Disabled</Switch>
        <Switch
          isSelected={dark}
          onChange={setDark}
          offIcon={<SunIcon />}
          onIcon={<MoonIcon />}
          hideLabel
        >
          Show mail dark
        </Switch>
      </div>
      <h3>Badge and busy indicator</h3>
      <div className="drafts-row">
        <Badge>12</Badge>
        <Badge tone="neutral">Draft</Badge>
        <BusyIndicator label="Loading messages" />
      </div>
    </>
  );
}

const NOTICES = {
  info: "New messages are loaded in the background.",
  warning: "The mailbox has not been reached for two hours.",
  error: "The mailbox cannot be reached. Check the connection and try again.",
  success: "The password has been changed.",
} as const;
const KINDS = ["info", "warning", "error", "success"] as const;

function Notices(): ReactElement {
  return (
    <>
      <h2>Notices</h2>
      <h3>Banner</h3>
      <div className="drafts-stack">
        {KINDS.map((kind) => (
          <Notice
            key={kind}
            kind={kind}
            banner
            action={kind === "error" ? <Button>Try again</Button> : undefined}
          >
            {NOTICES[kind]}
          </Notice>
        ))}
      </div>
      <h3>Inline, with and without a title</h3>
      <div className="drafts-stack">
        {KINDS.map((kind) => (
          <Notice key={kind} kind={kind} title="Mailbox">
            {NOTICES[kind]}
          </Notice>
        ))}
        <Notice kind="info">Remote content is blocked in this message.</Notice>
      </div>
    </>
  );
}

function Dialogs(): ReactElement {
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [destructive, setDestructive] = useState(false);
  return (
    <>
      <h2>Dialogs</h2>
      <div className="drafts-row">
        <Button onPress={() => setDialog(true)}>Open dialog</Button>
        <Button onPress={() => setConfirm(true)}>Open confirmation</Button>
        <Button variant="destructive" onPress={() => setDestructive(true)}>
          Open destructive confirmation
        </Button>
      </div>
      <Dialog
        title="Edit signature"
        isOpen={dialog}
        onOpenChange={setDialog}
        actions={
          <Button variant="primary" onPress={() => setDialog(false)}>
            Save
          </Button>
        }
      >
        <TextField label="Name" defaultValue="Work" />
      </Dialog>
      <ConfirmDialog
        title="Discard this draft?"
        confirmLabel="Discard"
        isOpen={confirm}
        onOpenChange={setConfirm}
        onConfirm={() => undefined}
      />
      <ConfirmDialog
        title="Remove this device?"
        lost="The device can no longer read your mail until it signs in again."
        confirmLabel="Remove"
        destructive
        isOpen={destructive}
        onOpenChange={setDestructive}
        onConfirm={() => new Promise((resolve) => setTimeout(resolve, 1500))}
      />
    </>
  );
}

const MESSAGES = [
  {
    id: "m1",
    from: "Clara Hoffmann",
    subject: "Plans for Saturday",
    preview: "Shall we meet at the market at ten? I can bring the cake.",
  },
  {
    id: "m2",
    from: "Ben Okafor",
    subject: "Invoice March",
    preview: "Attached is the invoice for March. Payment within 14 days.",
  },
  {
    id: "m3",
    from: "Library",
    subject: "Your loan is due",
    preview: "The book you borrowed is due next Tuesday.",
  },
];

const FOLDERS: readonly TreeNode[] = [
  {
    id: "work",
    label: "anna@work.example",
    children: [
      { id: "inbox", label: "Inbox", badge: "3" },
      { id: "sent", label: "Sent" },
      {
        id: "projects",
        label: "Projects",
        children: [{ id: "garden", label: "Garden" }],
      },
    ],
  },
  { id: "home", label: "anna@home.example", children: [] },
];

function Collections(): ReactElement {
  const [message, setMessage] = useState<string | null>("m1");
  const [folder, setFolder] = useState<string | null>("inbox");
  const [action, setAction] = useState("");
  return (
    <>
      <h2>Lists and trees</h2>
      <div className="drafts-grid">
        <div className="drafts-box">
          <List
            aria-label="Messages"
            items={MESSAGES}
            selectedId={message}
            onSelect={setMessage}
          >
            {(item) => (
              <ListRow id={item.id} textValue={item.subject}>
                <strong>{item.from}</strong>
                <div>{item.subject}</div>
                <div>{item.preview}</div>
              </ListRow>
            )}
          </List>
        </div>
        <div className="drafts-box">
          <List
            aria-label="Messages"
            items={[]}
            renderEmpty={() => (
              <EmptyState title="No messages">This folder is empty.</EmptyState>
            )}
          >
            {(item: { id: string }) => (
              <ListRow id={item.id} textValue={item.id}>
                {item.id}
              </ListRow>
            )}
          </List>
        </div>
        <div className="drafts-box">
          <Tree
            aria-label="Folders"
            items={FOLDERS}
            selectedId={folder}
            onSelect={setFolder}
            defaultExpandedIds={["work"]}
          />
        </div>
      </div>
      <h2>Toolbar and menu</h2>
      <Toolbar aria-label="Message">
        <IconButton label="Reply" icon={<Icon path={ICONS.reply} />} />
        <IconButton label="Delete" icon={<Icon path={ICONS.trash} />} />
        <MenuButton
          label="More"
          icon={<Icon path={ICONS.more} />}
          items={[
            { id: "forward", label: "Forward" },
            { id: "unread", label: "Mark as unread" },
            { id: "delete", label: "Delete", destructive: true },
          ]}
          onAction={setAction}
        />
        <MenuButton
          label="Sort"
          items={[
            { id: "date", label: "By date" },
            { id: "sender", label: "By sender" },
          ]}
          onAction={setAction}
        />
      </Toolbar>
      <p>{action === "" ? " " : `Chosen: ${action}`}</p>
      <h2>Tabs</h2>
      <Tabs
        aria-label="Keys"
        tabs={[
          { id: "own", label: "Own keys", content: <p>Your own keys.</p> },
          {
            id: "recipients",
            label: "Recipient keys",
            content: <p>Keys of the people you write to.</p>,
          },
        ]}
      />
    </>
  );
}

function BlocksSheet(): ReactElement {
  return (
    <div className="drafts-sheet">
      <h1>Building blocks</h1>
      <Buttons />
      <Fields />
      <Notices />
      <Dialogs />
      <h2>Empty state</h2>
      <div className="drafts-box">
        <EmptyState
          title="No mailboxes yet"
          action={<Button variant="primary">Add mailbox</Button>}
        >
          Add a mailbox to read and write mail.
        </EmptyState>
      </div>
      <h2>Recovery code</h2>
      <RecoveryCodeDisplay code="K7QM2XRD9PLW4TBNHC6VJ3FY" />
      <Collections />
    </div>
  );
}

export const views: readonly DraftView[] = [
  {
    id: "blocks",
    name: "Building blocks",
    surface: "sheet",
    states: ["default"],
    render: () => <BlocksSheet />,
  },
];
