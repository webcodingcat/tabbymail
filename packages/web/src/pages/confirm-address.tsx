import type { ConfirmContactAddressResponse } from "@tabbymail/core";
import { BusyIndicator, Notice } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { EntryPage } from "../frame.js";
import { Link, useRouter } from "../router.js";
import { useSession } from "../session.js";
import { codeOf, failureText } from "./account-parts.js";

type State =
  | { name: "confirming" }
  | { name: "done"; address: string }
  | { name: "expired" }
  | { name: "failed"; text: string };

/**
 * Opened from the mailed link: confirms the new contact address at once,
 * without a session. A link works once, so the request is sent only once
 * per token even when the effect runs again.
 */
export function ConfirmAddressPage(): ReactElement {
  const { t } = useI18n("web");
  const { route } = useRouter();
  const { client, me, refresh } = useSession();
  const token = route.name === "confirmAddress" ? route.token : "";
  const [state, setState] = useState<State>({ name: "confirming" });
  const sent = useRef<{
    token: string;
    answer: Promise<ConfirmContactAddressResponse>;
  } | null>(null);
  const signedIn = me !== null;

  useEffect(() => {
    if (sent.current?.token !== token) {
      sent.current = { token, answer: client.confirmContactAddress(token) };
    }
    let active = true;
    sent.current.answer.then(
      ({ address }) => {
        if (!active) return;
        setState({ name: "done", address });
        // A signed-in session shows the new address in My account.
        if (signedIn) refresh().catch(() => undefined);
      },
      (error: unknown) => {
        if (!active) return;
        setState(
          codeOf(error) === "invalid_address_link"
            ? { name: "expired" }
            : { name: "failed", text: failureText(t, error) },
        );
      },
    );
    return () => {
      active = false;
    };
  }, [client, token, signedIn, refresh, t]);

  let body: ReactElement;
  switch (state.name) {
    case "confirming":
      body = <BusyIndicator label={t("account.busy")} />;
      break;
    case "expired":
      body = (
        <Notice kind="error" title={t("entry.confirmAddress.expiredTitle")}>
          {t("entry.confirmAddress.expiredText")}
        </Notice>
      );
      break;
    case "failed":
      body = <Notice kind="error">{state.text}</Notice>;
      break;
    case "done":
      body = (
        <>
          <Notice kind="success" title={t("entry.confirmAddress.doneTitle")}>
            {t("entry.confirmAddress.doneText", { address: state.address })}
          </Notice>
          <Link to="/account" className="web-entry-link">
            {t("entry.confirmAddress.toAccount")}
          </Link>
        </>
      );
  }
  return <EntryPage title={t("entry.confirmAddress.title")}>{body}</EntryPage>;
}
