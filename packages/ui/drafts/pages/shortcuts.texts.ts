import type { Messages } from "../../src/i18n/index.js";

export const en = {
  title: "Keyboard shortcuts",
  intro:
    "The shortcuts of the app. They cannot be changed, and there are no single-key shortcuts.",
  action: "Action",
  keys: "Keys",
  newMail: "New mail",
  reply: "Reply",
  replyAll: "Reply to all",
  forward: "Forward",
  search: "Search",
  send: "Send",
  delete: "Delete",
  settings: "Settings",
  key: {
    ctrl: "Ctrl",
    shift: "Shift",
    enter: "Enter",
    delete: "Delete",
  },
} as const;

export const de: Messages<typeof en> = {
  title: "Tastenkürzel",
  intro:
    "Die Tastenkürzel der App. Sie lassen sich nicht ändern, und es gibt keine Kürzel aus nur einer Taste.",
  action: "Aktion",
  keys: "Tasten",
  newMail: "Neue Mail",
  reply: "Antworten",
  replyAll: "Allen antworten",
  forward: "Weiterleiten",
  search: "Suchen",
  send: "Senden",
  delete: "Löschen",
  settings: "Einstellungen",
  key: {
    ctrl: "Strg",
    shift: "Umschalt",
    enter: "Eingabe",
    delete: "Entf",
  },
};
