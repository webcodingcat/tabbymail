import "./admin.css";
import {
  ServiceError,
  type AdminAccount,
  type CreateInvitationResponse,
} from "@tabbymail/core";
import {
  Badge,
  BusyIndicator,
  Button,
  ConfirmDialog,
  List,
  ListRow,
  MenuButton,
  Notice,
  TextField,
} from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { AccountShell } from "../frame.js";
import { useSession } from "../session.js";

type T = ReturnType<typeof useI18n<"web">>["t"];
type Action = "deactivate" | "reactivate" | "grant" | "revoke" | "delete";
interface Confirm {
  action: "deactivate" | "delete" | "revoke";
  account: AdminAccount;
}

function actionsOf(
  account: AdminAccount,
  t: T,
): { id: Action; label: string; destructive?: boolean }[] {
  const items: { id: Action; label: string; destructive?: boolean }[] = [];
  if (account.state === "active")
    items.push({ id: "deactivate", label: t("account.admin.deactivate") });
  if (account.state === "deactivated")
    items.push({ id: "reactivate", label: t("account.admin.reactivate") });
  if (account.state !== "invited")
    items.push(
      account.isAdmin
        ? { id: "revoke", label: t("account.admin.revoke") }
        : { id: "grant", label: t("account.admin.grant") },
    );
  items.push({
    id: "delete",
    label: t("account.admin.delete"),
    destructive: true,
  });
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

function codeOf(error: unknown): string {
  return error instanceof ServiceError ? error.code : "failed";
}

function Section(props: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className="web-admin-section">
      <h2>{props.title}</h2>
      {props.children}
    </section>
  );
}

/**
 * Administration: invite a user (the mail goes out in the current interface
 * language) and manage the accounts. The last active administrator has no
 * actions; deactivating, deleting and removing the right ask first.
 */
export function AdminPage(): ReactElement {
  const { t, language } = useI18n("web");
  const { client, handleError, refresh } = useSession();
  const [accounts, setAccounts] = useState<AdminAccount[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const [username, setUsername] = useState("");
  const [address, setAddress] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [invited, setInvited] = useState<
    (CreateInvitationResponse & { address: string }) | null
  >(null);
  const [copied, setCopied] = useState(false);

  const messageOf = (error: unknown): string => {
    switch (codeOf(error)) {
      case "network_error":
        return t("entry.unreachable");
      case "last_administrator":
        return t("account.admin.lastAdmin");
      default:
        return t("entry.failed");
    }
  };

  const load = useCallback(async (): Promise<void> => {
    try {
      setAccounts(await client.listAccounts());
      setLoadFailed(false);
    } catch (error) {
      if (handleError(error)) return;
      if (codeOf(error) === "forbidden") {
        // No longer an administrator (own right removed): reading the
        // account again lets the router lead on to My account.
        await refresh().catch(handleError);
        return;
      }
      setLoadFailed(true);
    }
  }, [client, handleError, refresh]);

  useEffect(() => {
    void load();
  }, [load]);

  async function perform(action: Action, account: AdminAccount): Promise<void> {
    setActionError(null);
    try {
      switch (action) {
        case "deactivate":
          await client.deactivate(account.id);
          break;
        case "reactivate":
          await client.reactivate(account.id);
          break;
        case "grant":
          await client.grantAdmin(account.id);
          break;
        case "revoke":
          await client.revokeAdmin(account.id);
          break;
        case "delete":
          await client.deleteAccount(account.id);
          break;
      }
    } catch (error) {
      if (handleError(error)) return;
      setActionError(messageOf(error));
    }
    await load();
  }

  function choose(action: Action, account: AdminAccount): void {
    if (action === "deactivate" || action === "delete" || action === "revoke")
      setConfirm({ action, account });
    else void perform(action, account);
  }

  async function invite(): Promise<void> {
    setInviting(true);
    setInviteError(null);
    setInvited(null);
    setCopied(false);
    const contactAddress = address.trim();
    try {
      const result = await client.invite({
        username: username.trim(),
        contactAddress,
        language,
      });
      setInvited({ ...result, address: contactAddress });
      await load();
    } catch (error) {
      if (!handleError(error)) {
        const code = codeOf(error);
        setInviteError(
          code === "invalid_username"
            ? t("account.admin.invalidUsername")
            : code === "invalid_address"
              ? t("account.admin.invalidAddress")
              : code === "username_taken"
                ? t("account.admin.usernameTaken")
                : messageOf(error),
        );
      }
    } finally {
      setInviting(false);
    }
  }

  let list: ReactNode;
  if (accounts === null && loadFailed)
    list = (
      <Notice
        kind="error"
        action={
          <Button onPress={() => void load()}>
            {t("account.admin.errorAction")}
          </Button>
        }
      >
        {t("account.admin.error")}
      </Notice>
    );
  else if (accounts === null)
    list = <BusyIndicator label={t("account.busy")} />;
  else {
    const admins = accounts.filter(
      (a) => a.isAdmin && a.state === "active",
    ).length;
    list = (
      <List aria-label={t("account.admin.accounts")} items={accounts}>
        {(account) => {
          const last =
            account.isAdmin && account.state === "active" && admins === 1;
          return (
            <ListRow id={account.id} textValue={account.username}>
              <div className="web-admin-row">
                <div>
                  <strong>{account.username}</strong>{" "}
                  <Badge
                    tone={account.state === "active" ? "accent" : "neutral"}
                  >
                    {t(`account.admin.state.${account.state}`)}
                  </Badge>{" "}
                  {account.isAdmin ? (
                    <Badge tone="neutral">
                      {t("account.admin.administrator")}
                    </Badge>
                  ) : null}
                  <div className="web-admin-muted">
                    {account.contactAddress}
                  </div>
                  {last ? (
                    <div className="web-admin-muted">
                      {t("account.admin.lastAdmin")}
                    </div>
                  ) : null}
                </div>
                {last ? null : (
                  <MenuButton
                    label={t("account.admin.actions", {
                      name: account.username,
                    })}
                    icon={MORE_ICON}
                    items={actionsOf(account, t)}
                    onAction={(id) => choose(id as Action, account)}
                  />
                )}
              </div>
            </ListRow>
          );
        }}
      </List>
    );
  }

  const name = confirm?.account.username ?? "";
  return (
    <AccountShell title={t("account.admin.title")}>
      <Section title={t("account.admin.invite")}>
        {invited !== null ? (
          invited.mailSent ? (
            <Notice kind="success">
              {t("account.admin.invited", { address: invited.address })}
            </Notice>
          ) : (
            <Notice kind="warning">{t("account.admin.mailNotSent")}</Notice>
          )
        ) : null}
        {inviteError !== null ? (
          <Notice kind="error">{inviteError}</Notice>
        ) : null}
        <form
          className="web-admin-form"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void invite();
          }}
        >
          <TextField
            label={t("account.admin.userName")}
            value={username}
            onChange={(value) => {
              setUsername(value);
              setInvited(null);
            }}
            isRequired
            isDisabled={inviting}
          />
          <TextField
            label={t("account.admin.address")}
            type="email"
            value={address}
            onChange={(value) => {
              setAddress(value);
              setInvited(null);
            }}
            isRequired
            isDisabled={inviting}
          />
          {invited !== null ? (
            <div className="web-admin-link">
              <TextField label={t("account.admin.link")} value={invited.link} />
              <Button
                onPress={() => {
                  navigator.clipboard.writeText(invited.link).then(
                    () => setCopied(true),
                    () => undefined,
                  );
                }}
              >
                {copied ? t("account.admin.copied") : t("account.admin.copy")}
              </Button>
            </div>
          ) : (
            <Button variant="primary" type="submit" isPending={inviting}>
              {t("account.admin.send")}
            </Button>
          )}
        </form>
      </Section>
      <Section title={t("account.admin.accounts")}>
        {actionError !== null ? (
          <Notice kind="error">{actionError}</Notice>
        ) : null}
        <div className="web-admin-box">{list}</div>
      </Section>
      <ConfirmDialog
        title={
          confirm?.action === "delete"
            ? t("account.admin.deleteTitle", { name })
            : confirm?.action === "deactivate"
              ? t("account.admin.deactivateTitle", { name })
              : t("account.admin.revokeTitle", { name })
        }
        {...(confirm?.action === "delete"
          ? { lost: t("account.admin.deleteLost"), destructive: true }
          : confirm?.action === "deactivate"
            ? { lost: t("account.admin.deactivateLost") }
            : {})}
        confirmLabel={
          confirm?.action === "delete"
            ? t("account.admin.delete")
            : confirm?.action === "deactivate"
              ? t("account.admin.deactivate")
              : t("account.admin.revoke")
        }
        isOpen={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        onConfirm={() =>
          confirm === null
            ? undefined
            : perform(confirm.action, confirm.account)
        }
      />
    </AccountShell>
  );
}
