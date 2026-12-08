import "./devices.css";
import { ServiceError, type DeviceInfo } from "@tabbymail/core";
import {
  BusyIndicator,
  Button,
  ConfirmDialog,
  EmptyState,
  List,
  ListRow,
  Notice,
} from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { AccountShell } from "../frame.js";
import { useSession } from "../session.js";

/**
 * My devices: the devices signed in to the account, newest last contact
 * first (the order of the service). "Remove" asks first, says what the
 * device loses, and reloads the list afterwards.
 */
export function DevicesPage(): ReactElement {
  const { t, language } = useI18n("web");
  const { client, handleError } = useSession();
  const [devices, setDevices] = useState<DeviceInfo[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<DeviceInfo | null>(null);

  const format = useMemo(
    () =>
      new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [language],
  );
  const date = (iso: string): string => format.format(new Date(iso));

  const load = useCallback(async (): Promise<void> => {
    setLoadFailed(false);
    try {
      setDevices(await client.listDevices());
    } catch (error) {
      if (handleError(error)) return;
      setDevices(null);
      setLoadFailed(true);
    }
  }, [client, handleError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(device: DeviceInfo): Promise<void> {
    setRemoveError(null);
    try {
      await client.lockDevice(device.id);
    } catch (error) {
      if (handleError(error)) return;
      // A device that is already gone (not_found) only needs the reload.
      if (!(error instanceof ServiceError && error.code === "not_found")) {
        setRemoveError(
          error instanceof ServiceError && error.code === "network_error"
            ? t("entry.unreachable")
            : t("entry.failed"),
        );
      }
    }
    await load();
  }

  let body: ReactNode;
  if (loadFailed)
    body = (
      <Notice
        kind="error"
        action={
          <Button onPress={() => void load()}>
            {t("account.devices.errorAction")}
          </Button>
        }
      >
        {t("account.devices.error")}
      </Notice>
    );
  else if (devices === null) body = <BusyIndicator label={t("account.busy")} />;
  else
    body = (
      <List
        aria-label={t("account.devices.list")}
        items={devices}
        renderEmpty={() => (
          <EmptyState title={t("account.devices.empty")}>
            {t("account.devices.emptyText")}
          </EmptyState>
        )}
      >
        {(device) => (
          <ListRow id={device.id} textValue={device.name}>
            <div className="web-devices-row">
              <div>
                <strong>{device.name}</strong>
                <div>
                  {device.kind === "desktop"
                    ? t("account.kind.desktop")
                    : device.kind}
                </div>
                <div className="web-devices-muted">
                  {t("account.devices.firstSignIn", {
                    date: date(device.firstSignIn),
                  })}{" "}
                  ·{" "}
                  {t("account.devices.lastContact", {
                    date: date(device.lastContact),
                  })}
                </div>
              </div>
              <Button variant="destructive" onPress={() => setRemoving(device)}>
                {t("account.devices.remove")}
              </Button>
            </div>
          </ListRow>
        )}
      </List>
    );

  return (
    <AccountShell title={t("account.devices.title")}>
      {removeError !== null ? (
        <div className="web-devices-error">
          <Notice kind="error">{removeError}</Notice>
        </div>
      ) : null}
      <div className="web-devices-box">{body}</div>
      <ConfirmDialog
        title={t("account.devices.confirmTitle", {
          name: removing?.name ?? "",
        })}
        lost={t("account.devices.lost")}
        confirmLabel={t("account.devices.remove")}
        destructive
        isOpen={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        onConfirm={() => (removing === null ? undefined : remove(removing))}
      />
    </AccountShell>
  );
}
