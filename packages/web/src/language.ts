import {
  createTranslator,
  type LanguageStorage,
  type Translator,
} from "@tabbymail/ui/i18n";

/** Translator of the web interface: follows the browser language until the user picks one. */
export function createWebTranslator(
  navigatorLanguage: string | undefined,
  storage: LanguageStorage | null,
): Translator {
  return createTranslator({ navigatorLanguage, storage });
}
