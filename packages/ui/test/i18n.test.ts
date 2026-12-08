import { describe, expect, it } from "vitest";
import {
  createTranslator,
  LANGUAGE_STORAGE_KEY,
  resolveLanguage,
  type LanguageStorage,
} from "../src/i18n/index.js";

function memoryStorage(
  initial: Record<string, string> = {},
): LanguageStorage & {
  values: Map<string, string>;
} {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("i18n", () => {
  describe("APP_02_FollowsSystemLanguage", () => {
    const cases: [string | undefined, "de" | "en"][] = [
      ["de", "de"],
      ["de-DE", "de"],
      ["DE-at", "de"],
      ["en-US", "en"],
      ["en", "en"],
      ["fr-FR", "en"],
      ["", "en"],
      [undefined, "en"],
    ];
    for (const [navigatorLanguage, expected] of cases) {
      it(`${JSON.stringify(navigatorLanguage) ?? "undefined"} -> ${expected}`, () => {
        expect(resolveLanguage(navigatorLanguage, null)).toBe(expected);
        const translator = createTranslator({
          navigatorLanguage,
          storage: memoryStorage(),
        });
        expect(translator.language()).toBe(expected);
      });
    }

    it("shows the label in the system language", () => {
      const german = createTranslator({
        navigatorLanguage: "de-DE",
        storage: memoryStorage(),
      });
      const english = createTranslator({
        navigatorLanguage: "en-US",
        storage: memoryStorage(),
      });
      expect(german.i18n.t("blocks:languageSelect.label")).toBe("Sprache");
      expect(english.i18n.t("blocks:languageSelect.label")).toBe("Language");
    });
  });

  it("APP_02_Switch", async () => {
    const storage = memoryStorage();
    const translator = createTranslator({
      navigatorLanguage: "de-DE",
      storage,
    });
    expect(translator.language()).toBe("de");
    let notified = 0;
    translator.subscribe(() => {
      notified += 1;
    });

    await translator.setLanguage("en");

    expect(translator.language()).toBe("en");
    expect(translator.i18n.t("blocks:languageSelect.label")).toBe("Language");
    expect(notified).toBeGreaterThan(0);
    expect(storage.values.get(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(LANGUAGE_STORAGE_KEY).toBe("tabbymail.language");

    const restarted = createTranslator({ navigatorLanguage: "de-DE", storage });
    expect(restarted.language()).toBe("en");
    expect(restarted.i18n.t("blocks:languageSelect.label")).toBe("Language");

    const invalid = memoryStorage({ [LANGUAGE_STORAGE_KEY]: "fr" });
    expect(resolveLanguage("de-DE", "fr")).toBe("de");
    expect(
      createTranslator({
        navigatorLanguage: "de-DE",
        storage: invalid,
      }).language(),
    ).toBe("de");
  });
});
