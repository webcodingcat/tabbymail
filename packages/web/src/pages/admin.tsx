import { useI18n } from "@tabbymail/ui/i18n";
import type { ReactElement } from "react";

/** Administration; its content comes with plan 03-12. */
export function AdminPage(): ReactElement {
  const { t } = useI18n("web");
  return (
    <main className="page">
      <h1>{t("account.admin.title")}</h1>
    </main>
  );
}
