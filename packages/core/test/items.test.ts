import { describe, expect, it } from "vitest";
import {
  decryptItem,
  encryptItem,
  settingItemId,
  type ItemContext,
} from "../src/index.ts";

function randomKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

function contains(haystack: Uint8Array, needle: Uint8Array): boolean {
  outer: for (let i = 0; i + needle.length <= haystack.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

const UUID_FORM =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("items", () => {
  describe("SYNC_02", () => {
    const accountKey = randomKey();
    const context: ItemContext = {
      accountId: "0b6f4a52-3c1e-4d8a-9f27-5e1a2b3c4d5e",
      itemId: "7d9e2f10-6a4b-4c3d-8e5f-1a2b3c4d5e6f",
      collection: "signature",
      keyGeneration: 1,
    };
    const content = {
      schema: 1,
      name: "Work signature plaintext",
      html: "<p>Kind regards, secret-marker-xyz</p>",
      text: "Kind regards, secret-marker-xyz",
      futureField: { nested: ["kept", 42] },
    };
    const seal = () => encryptItem(content, accountKey, context);

    it("encrypts and decrypts", () => {
      const envelope = seal();
      expect(envelope[0]).toBe(0x01);
      const encoder = new TextEncoder();
      for (const plain of [
        "secret-marker-xyz",
        "Work signature plaintext",
        "futureField",
        "schema",
      ]) {
        expect(contains(envelope, encoder.encode(plain))).toBe(false);
      }
      expect(decryptItem(envelope, accountKey, context)).toEqual(content);
    });

    it.each<[string, () => Uint8Array, Partial<ItemContext>]>([
      ["wrong account key", randomKey, {}],
      [
        "other account id",
        () => accountKey,
        { accountId: "1c7a5b63-4d2f-4e9b-8a38-6f2b3c4d5e6f" },
      ],
      [
        "other item id",
        () => accountKey,
        { itemId: "8e0f3a21-7b5c-4d4e-9f60-2b3c4d5e6f70" },
      ],
      ["other collection", () => accountKey, { collection: "setting" }],
      ["other key generation", () => accountKey, { keyGeneration: 2 }],
    ])("rejects %s", (_name, key, change) => {
      const envelope = seal();
      expect(decryptItem(envelope, accountKey, context)).toEqual(content);
      expect(() =>
        decryptItem(envelope, key(), { ...context, ...change }),
      ).toThrow();
    });
  });

  it("SYNC_03_SettingId", () => {
    const accountKey = randomKey();
    const id = settingItemId(accountKey, "theme");
    expect(id).toMatch(UUID_FORM);
    // A second device holds the same account key in its own copy.
    expect(settingItemId(Uint8Array.from(accountKey), "theme")).toBe(id);
    expect(settingItemId(accountKey, "language")).not.toBe(id);
    expect(settingItemId(randomKey(), "theme")).not.toBe(id);
  });
});
