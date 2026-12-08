import * as blocks from "./blocks.js";
import * as page from "./page.js";
import * as window from "./window.js";

/** All interface texts by language and namespace. */
export const resources = {
  en: {
    blocks: blocks.en,
    app: { window: window.en },
    web: { page: page.en },
  },
  de: {
    blocks: blocks.de,
    app: { window: window.de },
    web: { page: page.de },
  },
} as const;
