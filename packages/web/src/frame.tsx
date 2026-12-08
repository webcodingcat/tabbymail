import { Button, LanguageSelect, Notice } from "@tabbymail/ui/blocks";
import { useI18n } from "@tabbymail/ui/i18n";
import { useState, type ReactElement, type ReactNode } from "react";
import { Link, useRouter } from "./router.js";
import { useSession } from "./session.js";

/** The frame of the pages before sign-in: name, one centred column, language. */
export function EntryPage(props: {
  title: string;
  children: ReactNode;
}): ReactElement {
  const { t } = useI18n("web");
  return (
    <div className="web-entry">
      <header className="web-entry-header">
        <span className="web-entry-product">{t("entry.product")}</span>
      </header>
      <main className="web-entry-main">
        <h1>{props.title}</h1>
        {props.children}
      </main>
      <footer className="web-entry-footer">
        <LanguageSelect />
      </footer>
    </div>
  );
}

/**
 * The frame of the signed-in pages: navigation (Administration only for
 * administrators) and Sign out above the page's content.
 */
export function AccountShell(props: {
  title: string;
  children: ReactNode;
}): ReactElement {
  const { t } = useI18n("web");
  const { route } = useRouter();
  const { me, signOut } = useSession();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const links: [string, string, boolean][] = [
    ["/account", t("account.nav.myAccount"), route.name === "account"],
    ["/devices", t("account.nav.myDevices"), route.name === "devices"],
  ];
  if (me?.isAdmin === true) {
    links.push([
      "/admin",
      t("account.nav.administration"),
      route.name === "admin",
    ]);
  }

  async function onSignOut(): Promise<void> {
    setPending(true);
    setFailed(false);
    try {
      await signOut();
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <div className="web-shell">
      <header className="web-shell-header">
        <nav aria-label={t("account.nav.label")} className="web-shell-nav">
          {links.map(([to, label, current]) => (
            <Link key={to} to={to} current={current}>
              {label}
            </Link>
          ))}
        </nav>
        <Button isPending={pending} onPress={() => void onSignOut()}>
          {t("account.nav.signOut")}
        </Button>
      </header>
      <main className="web-shell-main">
        {failed ? <Notice kind="error">{t("entry.failed")}</Notice> : null}
        <h1>{props.title}</h1>
        {props.children}
      </main>
    </div>
  );
}
