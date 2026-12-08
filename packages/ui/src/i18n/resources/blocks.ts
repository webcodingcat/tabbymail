import type { Messages } from "../types.js";

export const en = {
  languageSelect: {
    label: "Language",
  },
} as const;

export const de: Messages<typeof en> = {
  languageSelect: {
    label: "Sprache",
  },
};
