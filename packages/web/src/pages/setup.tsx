import { useI18n } from "@tabbymail/ui/i18n";
import type { ReactElement } from "react";

/** Account setup from the invitation in the route; the form comes with plan 03-11. */
export function SetupPage(): ReactElement {
  const { t } = useI18n("web");
  return (
    <main className="page">
      <h1>{t("entry.setup.title")}</h1>
    </main>
  );
}
