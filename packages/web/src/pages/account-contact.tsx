import { Button, Notice, TextField } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type FormEvent, type ReactElement } from "react";
import { useSession } from "../session.js";
import { AccountSection, codeOf, failureText } from "./account-parts.js";

/**
 * The contact address: the current one, and a new one that counts only
 * once the link mailed to it is opened.
 */
export function ContactSection(): ReactElement {
  const { t } = useI18n("web");
  const { client, me, handleError } = useSession();
  const [address, setAddress] = useState("");
  const [addressError, setAddressError] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    const wanted = address.trim();
    setBusy(true);
    setError(undefined);
    try {
      await client.changeContactAddress(wanted);
      setAddress("");
      setPending(wanted);
    } catch (failure) {
      if (handleError(failure)) return;
      switch (codeOf(failure)) {
        case "invalid_address":
          setAddressError(t("account.contact.invalidAddress"));
          break;
        case "same_address":
          setAddressError(t("account.contact.sameAddress"));
          break;
        case "mail_unavailable":
          setError(t("account.contact.mailNotSent"));
          break;
        default:
          setError(failureText(t, failure));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountSection title={t("account.contact.title")}>
      <p>
        <span className="web-account-muted">
          {t("account.contact.current")}:{" "}
        </span>
        {me?.contactAddress}
      </p>
      {pending !== null ? (
        <Notice kind="info">
          {t("account.contact.pending", { address: pending })}
        </Notice>
      ) : null}
      <form
        className="web-account-form"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void submit();
        }}
      >
        {error !== undefined ? <Notice kind="error">{error}</Notice> : null}
        <TextField
          label={t("account.contact.new")}
          type="email"
          value={address}
          onChange={(value) => {
            setAddress(value);
            setAddressError(undefined);
          }}
          {...(addressError !== undefined
            ? { errorMessage: addressError }
            : {})}
          isRequired
          isDisabled={busy}
        />
        <Button type="submit" isPending={busy}>
          {t("account.contact.save")}
        </Button>
      </form>
    </AccountSection>
  );
}
