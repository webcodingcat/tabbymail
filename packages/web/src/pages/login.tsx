import { Notice } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import type { ReactElement } from "react";
import { useSession } from "../session.js";

/** Sign-in; the form comes with plan 03-11. */
export function LoginPage(): ReactElement {
  const { t } = useI18n("web");
  const { notice } = useSession();
  return (
    <main className="page">
      <h1>{t("entry.signIn.title")}</h1>
      {notice === "sessionEnded" ? (
        <Notice kind="info">{t("entry.signIn.sessionEnded")}</Notice>
      ) : null}
    </main>
  );
}
