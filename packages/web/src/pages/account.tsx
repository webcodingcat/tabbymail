import { useI18n } from "@tabbymail/ui/i18n";
import type { ReactElement } from "react";

/** My account; its content comes with plan 03-11. */
export function AccountPage(): ReactElement {
  const { t } = useI18n("web");
  return (
    <main className="page">
      <h1>{t("account.nav.myAccount")}</h1>
    </main>
  );
}
