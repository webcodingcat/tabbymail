import type { TFunction } from "i18next";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from "react";
import { I18nProvider } from "react-aria-components";
import type { Language, Translator } from "./index.js";

type Namespace = "blocks" | "app" | "web";

const TranslatorContext = createContext<Translator | null>(null);

function useLanguage(translator: Translator): Language {
  return useSyncExternalStore(
    translator.subscribe,
    translator.language,
    translator.language,
  );
}

/** Provides the translator and keeps react-aria and `<html lang>` in step. */
export function I18nRoot(props: {
  translator: Translator;
  children: ReactNode;
}): ReactElement {
  const { translator, children } = props;
  const language = useLanguage(translator);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <TranslatorContext.Provider value={translator}>
      <I18nProvider locale={language === "de" ? "de-DE" : "en-US"}>
        {children}
      </I18nProvider>
    </TranslatorContext.Provider>
  );
}

/** Texts of one namespace; re-renders when the language changes. */
export function useI18n<N extends Namespace>(
  ns: N,
): {
  t: TFunction<N>;
  language: Language;
  setLanguage(language: Language): Promise<void>;
} {
  const translator = useContext(TranslatorContext);
  if (!translator) throw new Error("useI18n needs an I18nRoot above it");
  const language = useLanguage(translator);
  const t = useMemo(
    () => translator.i18n.getFixedT<N, undefined, N>(language, ns),
    [translator, language, ns],
  );
  return { t, language, setLanguage: translator.setLanguage };
}
