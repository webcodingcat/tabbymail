import { LanguageSelect } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import type { ReactElement } from "react";
import { AccountShell } from "../frame.js";
import { useSession } from "../session.js";

/**
 * My account: user name, contact address and the language switch (which
 * also changes the account's language). Password, second factor and
 * recovery code follow in phase 05.
 */
export function AccountPage(): ReactElement {
  const { t } = useI18n("web");
  const { me } = useSession();
  return (
    <AccountShell title={t("account.nav.myAccount")}>
      <dl className="web-account-facts">
        <dt>{t("account.account.userName")}</dt>
        <dd>{me?.username}</dd>
        <dt>{t("account.account.contactAddress")}</dt>
        <dd>{me?.contactAddress}</dd>
      </dl>
      <LanguageSelect />
    </AccountShell>
  );
}
