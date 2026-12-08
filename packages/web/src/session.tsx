import { ServiceClient, ServiceError, type MeResponse } from "@tabbymail/core";
import type { Translator } from "@tabbymail/ui/i18n";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useRouter } from "./router.js";

export interface Session {
  /** The one client of the page; its CSRF token lives here. */
  client: ServiceClient;
  /** True until the first `me()` has answered. */
  loading: boolean;
  /** The signed-in account, or null when signed out. */
  me: MeResponse | null;
  /** Set when a session ended while the page was open; sign-in shows it. */
  notice: "sessionEnded" | null;
  /** Reads the account again, after sign-in for example. */
  refresh(): Promise<void>;
  signOut(): Promise<void>;
  /**
   * Handles a `not_signed_in` answer (forgets the account and opens
   * sign-in with the notice) and a `second_factor_setup_required` answer
   * (reads the account again, which leads to the open steps). Returns
   * false for every other error.
   */
  handleError(error: unknown): boolean;
  /**
   * The password of a sign-in with the recovery code, kept in memory only
   * until the new recovery code is stored (it wraps the account key anew).
   */
  recoveryPassword(): string | null;
  setRecoveryPassword(password: string | null): void;
}

const SessionContext = createContext<Session | null>(null);

function isNotSignedIn(error: unknown): boolean {
  return error instanceof ServiceError && error.code === "not_signed_in";
}

function isSetupRequired(error: unknown): boolean {
  return (
    error instanceof ServiceError &&
    error.code === "second_factor_setup_required"
  );
}

export function SessionProvider(props: {
  translator: Translator;
  children: ReactNode;
}): ReactElement {
  const { translator, children } = props;
  const { navigate } = useRouter();
  const client = useMemo(
    () => new ServiceClient({ baseUrl: window.location.origin }),
    [],
  );
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [notice, setNotice] = useState<"sessionEnded" | null>(null);
  const signedIn = useRef(false);
  const heldPassword = useRef<string | null>(null);
  useEffect(() => {
    signedIn.current = me !== null;
  }, [me]);

  useEffect(() => {
    let active = true;
    client.me().then(
      (account) => {
        if (!active) return;
        setMe(account);
        setLoading(false);
      },
      () => {
        // No session (or no server): the guarded pages lead to sign-in.
        if (active) setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [client]);

  const handleError = useCallback(
    (error: unknown): boolean => {
      if (isSetupRequired(error)) {
        client.me().then(setMe, () => undefined);
        return true;
      }
      if (!isNotSignedIn(error)) return false;
      setMe(null);
      setNotice("sessionEnded");
      navigate("/login", { replace: true });
      return true;
    },
    [client, navigate],
  );

  // The language switch also changes the account's language (later mail).
  useEffect(
    () =>
      translator.subscribe(() => {
        if (!signedIn.current) return;
        client.setLanguage(translator.language()).catch(handleError);
      }),
    [translator, client, handleError],
  );

  const refresh = useCallback(async () => {
    const account = await client.me();
    setMe(account);
    setNotice(null);
  }, [client]);

  const signOut = useCallback(async () => {
    try {
      await client.signOut();
    } catch (error) {
      if (!isNotSignedIn(error)) throw error;
    }
    heldPassword.current = null;
    setMe(null);
    setNotice(null);
    navigate("/login");
  }, [client, navigate]);

  const recoveryPassword = useCallback(() => heldPassword.current, []);
  const setRecoveryPassword = useCallback((password: string | null) => {
    heldPassword.current = password;
  }, []);

  const session = useMemo(
    () => ({
      client,
      loading,
      me,
      notice,
      refresh,
      signOut,
      handleError,
      recoveryPassword,
      setRecoveryPassword,
    }),
    [
      client,
      loading,
      me,
      notice,
      refresh,
      signOut,
      handleError,
      recoveryPassword,
      setRecoveryPassword,
    ],
  );
  return (
    <SessionContext.Provider value={session}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a SessionProvider above it");
  return session;
}
