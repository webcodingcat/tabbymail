import { describe, expect, it } from "vitest";
import { createWebTranslator } from "../src/language.js";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe("web", () => {
  it("ACC_10", async () => {
    const storage = memoryStorage();
    const translator = createWebTranslator("de-DE", storage);
    expect(translator.i18n.t("web:page.deriveKeys")).toBe("Schlüssel ableiten");

    await translator.setLanguage("en");

    expect(translator.i18n.t("web:page.deriveKeys")).toBe("Derive keys");
    expect(storage.values.get("tabbymail.language")).toBe("en");
  });
});
