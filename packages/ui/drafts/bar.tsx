import { useEffect, useState, type ReactElement } from "react";
import {
  LANGUAGE_NAMES,
  LANGUAGES,
  useI18n,
  type Language,
} from "../src/i18n/index.js";
import { views, type DraftView } from "./registry.js";

// The bar above the drafts is English only and not part of the product.

type Theme = "system" | "light" | "dark";
type AppSize = "minimum" | "large";
type WebWidth = "phone" | "desktop";

const APP_SIZES: Readonly<Record<AppSize, { width: number; height: number }>> =
  {
    minimum: { width: 960, height: 600 },
    large: { width: 1440, height: 900 },
  };
// The sign-in window keeps its width and grows in height with its content.
const SIGN_IN_WINDOW = { width: 380 };
const WEB_WIDTHS: Readonly<Record<WebWidth, number>> = {
  phone: 390,
  desktop: 1280,
};

const SURFACE_NAMES: Readonly<Record<DraftView["surface"], string>> = {
  "app-small": "App",
  app: "App",
  web: "Web",
  sheet: "Sheet",
};

/** View and state from the address, e.g. "#app-mail/empty". */
function readHash(): { viewId: string; state: string } {
  const [viewId = "", state = "default"] = decodeURIComponent(
    window.location.hash.slice(1),
  ).split("/");
  return { viewId, state };
}

function frameSize(
  view: DraftView,
  appSize: AppSize,
  webWidth: WebWidth,
): { width?: number; height?: number } {
  switch (view.surface) {
    case "app":
      return APP_SIZES[appSize];
    case "app-small":
      return SIGN_IN_WINDOW;
    case "web":
      return { width: WEB_WIDTHS[webWidth] };
    case "sheet":
      return {};
  }
}

/** The drafts bar and the draft it shows. */
export function DraftsViewer(): ReactElement {
  const { language, setLanguage } = useI18n("blocks");
  const [selection, setSelection] = useState(readHash);
  const [theme, setTheme] = useState<Theme>("system");
  const [appSize, setAppSize] = useState<AppSize>("minimum");
  const [webWidth, setWebWidth] = useState<WebWidth>("desktop");

  const view = views.find((v) => v.id === selection.viewId) ?? views[0];
  const state =
    view !== undefined && view.states.includes(selection.state)
      ? selection.state
      : "default";

  useEffect(() => {
    const onHashChange = () => setSelection(readHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);

  function select(viewId: string, nextState: string) {
    window.location.hash = `${viewId}/${nextState}`;
  }

  if (view === undefined) return <p>No drafts found.</p>;

  return (
    <>
      <nav className="drafts-bar" aria-label="Drafts">
        <label>
          View
          <select
            value={view.id}
            onChange={(event) => select(event.target.value, "default")}
          >
            {views.map((v) => (
              <option key={v.id} value={v.id}>
                {SURFACE_NAMES[v.surface]}: {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          State
          <select
            value={state}
            onChange={(event) => select(view.id, event.target.value)}
            disabled={view.states.length < 2}
          >
            {view.states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          Language
          <select
            value={language}
            onChange={(event) =>
              void setLanguage(event.target.value as Language)
            }
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {LANGUAGE_NAMES[l]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Theme
          <select
            value={theme}
            onChange={(event) => setTheme(event.target.value as Theme)}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        {view.surface === "app" ? (
          <label>
            Window
            <select
              value={appSize}
              onChange={(event) => setAppSize(event.target.value as AppSize)}
            >
              <option value="minimum">Minimum 960 × 600</option>
              <option value="large">Large 1440 × 900</option>
            </select>
          </label>
        ) : null}
        {view.surface === "web" ? (
          <label>
            Width
            <select
              value={webWidth}
              onChange={(event) => setWebWidth(event.target.value as WebWidth)}
            >
              <option value="phone">Phone 390</option>
              <option value="desktop">Desktop 1280</option>
            </select>
          </label>
        ) : null}
      </nav>
      <div className="drafts-stage">
        <div
          className="drafts-frame"
          key={`${view.id}/${state}`}
          data-surface={view.surface}
          style={frameSize(view, appSize, webWidth)}
        >
          {view.render(state)}
        </div>
      </div>
    </>
  );
}
