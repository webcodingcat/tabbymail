import type { Messages } from "../types.js";

export const en = {
  languageSelect: {
    label: "Language",
  },
  passwordField: {
    show: "Show password",
    hide: "Hide password",
  },
  busy: "Working…",
} as const;

export const de: Messages<typeof en> = {
  languageSelect: {
    label: "Sprache",
  },
  passwordField: {
    show: "Passwort anzeigen",
    hide: "Passwort verbergen",
  },
  busy: "Wird ausgeführt…",
};
