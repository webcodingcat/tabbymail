import i18next, { type i18n } from "i18next";
import { resources } from "./resources/index.js";
import "./types.js";

export type { Messages } from "./types.js";
export { I18nRoot, useI18n } from "./react.js";

export type Language = "de" | "en";
export const LANGUAGES: readonly Language[] = ["de", "en"];
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  de: "Deutsch",
  en: "English",
};
export const LANGUAGE_STORAGE_KEY = "tabbymail.language";

/** The part of `Storage` the translator uses. */
export interface LanguageStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isLanguage(value: string | null): value is Language {
  return value === "de" || value === "en";
}

/**
 * A stored "de" or "en" wins; otherwise the primary subtag of the system or
 * browser language decides: German gives "de", everything else "en".
 */
export function resolveLanguage(
  navigatorLanguage: string | undefined,
  stored: string | null,
): Language {
  if (isLanguage(stored)) return stored;
  const primary = (navigatorLanguage ?? "").split("-")[0]?.toLowerCase();
  return primary === "de" ? "de" : "en";
}

export interface Translator {
  /** i18next instance with the namespaces "blocks", "app" and "web". */
  readonly i18n: i18n;
  language(): Language;
  /** Switches the language and remembers it in the storage. */
  setLanguage(language: Language): Promise<void>;
  /** Called after every language change; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

export function createTranslator(options: {
  navigatorLanguage: string | undefined;
  storage: LanguageStorage | null;
}): Translator {
  const { navigatorLanguage, storage } = options;
  let current = resolveLanguage(
    navigatorLanguage,
    storage?.getItem(LANGUAGE_STORAGE_KEY) ?? null,
  );
  const listeners = new Set<() => void>();
  const instance = i18next.createInstance();
  // Inline resources make init synchronous: texts are ready when it returns.
  void instance.init({
    lng: current,
    fallbackLng: "en",
    supportedLngs: LANGUAGES,
    ns: ["blocks", "app", "web"],
    defaultNS: "blocks",
    resources,
    interpolation: { escapeValue: false },
  });

  return {
    i18n: instance,
    language: () => current,
    setLanguage: async (language) => {
      await instance.changeLanguage(language);
      current = language;
      storage?.setItem(LANGUAGE_STORAGE_KEY, language);
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
