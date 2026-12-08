import type { Messages } from "../types.js";

export const en = {
  title: "Tabbymail",
  password: "Password",
  deriveKeys: "Derive keys",
  deriving: "Deriving keys…",
  derived:
    "Derived in {{milliseconds}} ms, authentication key starts with {{prefix}}",
  failed: "Derivation failed: {{message}}",
} as const;

export const de: Messages<typeof en> = {
  title: "Tabbymail",
  password: "Passwort",
  deriveKeys: "Schlüssel ableiten",
  deriving: "Schlüssel werden abgeleitet…",
  derived:
    "Abgeleitet in {{milliseconds}} ms, der Anmeldeschlüssel beginnt mit {{prefix}}",
  failed: "Ableitung fehlgeschlagen: {{message}}",
};
