import "@tabbymail/ui/styles.css";
import "./page.css";
import { BusyIndicator } from "@tabbymail/ui/blocks";
import { I18nRoot, useI18n } from "@tabbymail/ui/i18n";
import { StrictMode, useEffect, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { createWebTranslator } from "./language.js";
import { AccountPage } from "./pages/account.js";
import { AdminPage } from "./pages/admin.js";
import { ConfirmAddressPage } from "./pages/confirm-address.js";
import { DevicesPage } from "./pages/devices.js";
import { ForgotPasswordPage } from "./pages/forgot-password.js";
import { LoginPage } from "./pages/login.js";
import { RecoverySetupPage } from "./pages/recovery-setup.js";
import { ResetPage } from "./pages/reset.js";
import { SetupPage } from "./pages/setup.js";
import { RouterProvider, useRouter, type Route } from "./router.js";
import { SessionProvider, useSession } from "./session.js";

/** Where a page has to go instead, given the session; null to stay. */
function redirectOf(
  page: Route["name"],
  signedIn: boolean,
  isAdmin: boolean,
): string | null {
  switch (page) {
    case "login":
      return signedIn ? "/account" : null;
    case "account":
    case "devices":
      return signedIn ? null : "/login";
    case "admin":
      if (!signedIn) return "/login";
      return isAdmin ? null : "/account";
    case "invite":
    case "forgotPassword":
    case "reset":
    case "confirmAddress":
      return null;
  }
}

function Pages(): ReactElement {
  const { t } = useI18n("web");
  const { route, navigate } = useRouter();
  const { loading, me } = useSession();
  const redirect = loading
    ? null
    : redirectOf(route.name, me !== null, me?.isAdmin === true);

  useEffect(() => {
    if (redirect !== null) navigate(redirect, { replace: true });
  }, [redirect, navigate]);

  // Account setup, password reset and address confirmation need no session
  // and do not wait for one.
  if (route.name === "invite") return <SetupPage />;
  if (route.name === "forgotPassword") return <ForgotPasswordPage />;
  if (route.name === "reset") return <ResetPage />;
  if (route.name === "confirmAddress") return <ConfirmAddressPage />;
  if (loading || redirect !== null) {
    return (
      <main className="page">
        <BusyIndicator label={t("account.busy")} />
      </main>
    );
  }
  // Steps a recovery sign-in left open come before every other page.
  if (me !== null && me.requiredSteps.length > 0) return <RecoverySetupPage />;
  if (route.name === "login") return <LoginPage />;
  if (route.name === "devices") return <DevicesPage />;
  if (route.name === "admin") return <AdminPage />;
  return <AccountPage />;
}

const translator = createWebTranslator(navigator.language, localStorage);

const root = document.getElementById("root");
if (root === null) throw new Error("Element #root is missing");
createRoot(root).render(
  <StrictMode>
    <I18nRoot translator={translator}>
      <RouterProvider>
        <SessionProvider translator={translator}>
          <Pages />
        </SessionProvider>
      </RouterProvider>
    </I18nRoot>
  </StrictMode>,
);
