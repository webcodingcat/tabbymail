import "./account.css";
import { LanguageSelect } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import type { ReactElement } from "react";
import { AccountShell } from "../frame.js";
import { useSession } from "../session.js";
import { PasswordSection } from "./account-password.js";
import { RecoverySection } from "./account-recovery.js";
import { SecondFactorSection } from "./account-second-factor.js";

/**
 * My account: user name and contact address, then password, second factor
 * and recovery code, and the language switch (which also changes the
 * account's language).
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
      <PasswordSection />
      <SecondFactorSection />
      <RecoverySection />
      <section className="web-account-section">
        <LanguageSelect />
      </section>
    </AccountShell>
  );
}
