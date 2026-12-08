import type { ReactElement } from "react";

/** One screen draft: a view of the app or the web interface, or a sheet. */
export interface DraftView {
  /** For example "app-mail", "web-forgot-password", "blocks". */
  id: string;
  /** The view name exactly as under "Views" in UI-SPEC.md; for sheets a title. */
  name: string;
  /** Main window, small sign-in window, web page or a drafts-only sheet. */
  surface: "app" | "app-small" | "web" | "sheet";
  /** "default" first, then for example "empty", "busy", "error". */
  states: readonly string[];
  render(state: string): ReactElement;
}

// Every module in views/ and pages/ exports `views`; adding a file adds its
// drafts without touching a shared list.
const modules = import.meta.glob<readonly DraftView[]>(
  ["./views/*.tsx", "./pages/*.tsx"],
  { eager: true, import: "views" },
);

const SURFACE_ORDER: Readonly<Record<DraftView["surface"], number>> = {
  "app-small": 0,
  app: 1,
  web: 2,
  sheet: 3,
};

/** All drafts: app views first, then web views, then the sheets. */
export const views: readonly DraftView[] = Object.keys(modules)
  .sort()
  .flatMap((path) => modules[path] ?? [])
  .sort((a, b) => SURFACE_ORDER[a.surface] - SURFACE_ORDER[b.surface]);
