import { useMemo } from "react";
import { createTranslator, useI18n, type Messages } from "../src/i18n/index.js";

/** The translator of the drafts page; main.tsx hands it to I18nRoot. */
export const translator = createTranslator({
  navigatorLanguage: navigator.language,
  storage: localStorage,
});

type DraftT = (key: string, options?: Record<string, unknown>) => string;

/**
 * Texts of a draft group (`<group>.texts.ts` beside its module), added once
 * to the translator as namespace "draft-<group>"; returns `t` for the
 * current language.
 */
export function useDraftTexts<T extends object>(
  group: string,
  texts: { en: T; de: Messages<T> },
): DraftT {
  const { language } = useI18n("blocks");
  const ns = `draft-${group}`;
  const i18n = translator.i18n;
  if (!i18n.hasResourceBundle("en", ns)) {
    i18n.addResourceBundle("en", ns, texts.en);
    i18n.addResourceBundle("de", ns, texts.de);
  }
  // The product's keys are typed; the draft namespaces are not.
  return useMemo(
    () =>
      (
        i18n.getFixedT.bind(i18n) as unknown as (
          lng: string,
          ns: string,
        ) => DraftT
      )(language, ns),
    [i18n, language, ns],
  );
}
