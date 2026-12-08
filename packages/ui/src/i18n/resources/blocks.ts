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
  dialog: {
    close: "Close",
    cancel: "Cancel",
    lost: "This will be lost:",
  },
  recoveryCode: {
    heading: "Recovery code",
    copy: "Copy",
    copied: "Copied",
    print: "Print",
  },
  tree: {
    expand: "Expand",
    collapse: "Collapse",
  },
  menu: {
    more: "More",
  },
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
  dialog: {
    close: "Schließen",
    cancel: "Abbrechen",
    lost: "Dabei geht verloren:",
  },
  recoveryCode: {
    heading: "Wiederherstellungscode",
    copy: "Kopieren",
    copied: "Kopiert",
    print: "Drucken",
  },
  tree: {
    expand: "Aufklappen",
    collapse: "Zuklappen",
  },
  menu: {
    more: "Mehr",
  },
};
