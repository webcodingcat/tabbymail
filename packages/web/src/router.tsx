import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";

/** The pages of the web interface. */
export type Route =
  | { name: "login" }
  | { name: "account" }
  | { name: "devices" }
  | { name: "admin" }
  | { name: "invite"; token: string }
  | { name: "forgotPassword" }
  | { name: "reset"; token: string }
  | { name: "confirmAddress"; token: string };

/** Pages opened from a mailed link: the last path segment is the token. */
const TOKEN_PAGES = [
  ["invite", /^\/invite\/([^/]+)$/],
  ["reset", /^\/reset\/([^/]+)$/],
  ["confirmAddress", /^\/confirm-address\/([^/]+)$/],
] as const;

/**
 * The route of a path and the path the address bar should show: `/` leads
 * to My account (which sends signed-out visitors on to sign-in), anything
 * unknown to `/login`.
 */
export function resolvePath(pathname: string): { route: Route; path: string } {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/login") return { route: { name: "login" }, path };
  if (path === "/account" || path === "/") {
    return { route: { name: "account" }, path: "/account" };
  }
  if (path === "/devices") return { route: { name: "devices" }, path };
  if (path === "/admin") return { route: { name: "admin" }, path };
  if (path === "/forgot-password") {
    return { route: { name: "forgotPassword" }, path };
  }
  for (const [name, pattern] of TOKEN_PAGES) {
    const match = pattern.exec(path);
    if (match?.[1] === undefined) continue;
    try {
      return { route: { name, token: decodeURIComponent(match[1]) }, path };
    } catch {
      // A malformed escape is not a token; fall through to sign-in.
    }
  }
  return { route: { name: "login" }, path: "/login" };
}

/** The route of the current address; replaces the address if it was not canonical. */
function currentRoute(): Route {
  const { route, path } = resolvePath(window.location.pathname);
  if (path !== window.location.pathname) {
    window.history.replaceState(null, "", path);
  }
  return route;
}

interface Router {
  route: Route;
  /** Opens a page; `replace` keeps the current page out of the history. */
  navigate(path: string, options?: { replace?: boolean }): void;
}

const RouterContext = createContext<Router | null>(null);

/** A router on the history API: no reload between the pages. */
export function RouterProvider(props: { children: ReactNode }): ReactElement {
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onPopState = () => {
      setRoute(currentRoute());
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const navigate = useCallback(
    (path: string, options?: { replace?: boolean }) => {
      if (options?.replace === true) {
        window.history.replaceState(null, "", path);
      } else {
        window.history.pushState(null, "", path);
      }
      setRoute(currentRoute());
    },
    [],
  );

  const router = useMemo(() => ({ route, navigate }), [route, navigate]);
  return (
    <RouterContext.Provider value={router}>
      {props.children}
    </RouterContext.Provider>
  );
}

export function useRouter(): Router {
  const router = useContext(RouterContext);
  if (!router) throw new Error("useRouter needs a RouterProvider above it");
  return router;
}

/** A link to another page of the web interface, opened without a reload. */
export function Link(props: {
  to: string;
  className?: string;
  /** Marks the link of the page that is open. */
  current?: boolean;
  children: ReactNode;
}): ReactElement {
  const { navigate } = useRouter();
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    // Let the browser handle new tabs and windows.
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    event.preventDefault();
    navigate(props.to);
  }
  return (
    <a
      href={props.to}
      className={props.className}
      onClick={onClick}
      {...(props.current === true ? { "aria-current": "page" as const } : {})}
    >
      {props.children}
    </a>
  );
}
