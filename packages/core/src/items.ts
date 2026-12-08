import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, randomBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import type { ItemContent } from "./schemas.js";

export const COLLECTIONS = [
  "mailbox",
  "mail-password",
  "signature",
  "setting",
  "own-key",
  "peer-key",
] as const;
export type Collection = (typeof COLLECTIONS)[number];

export interface ItemContext {
  accountId: string;
  itemId: string;
  collection: string;
  keyGeneration: number;
}

const VERSION = 0x01;
const NONCE_LENGTH = 24;

function deriveKey(accountKey: Uint8Array, label: string): Uint8Array {
  return hkdf(sha256, accountKey, undefined, utf8ToBytes(label), 32);
}

function associatedData(context: ItemContext): Uint8Array {
  return utf8ToBytes(
    `tabbymail:item:v1|${context.accountId}|${context.itemId}|${context.collection}|${context.keyGeneration}`,
  );
}

/** 0x01 | nonce (24) | ciphertext and tag; key HKDF(accountKey, "tabbymail/items/v1"). */
export function encryptItem(
  content: ItemContent,
  accountKey: Uint8Array,
  context: ItemContext,
): Uint8Array {
  const nonce = randomBytes(NONCE_LENGTH);
  const sealed = xchacha20poly1305(
    deriveKey(accountKey, "tabbymail/items/v1"),
    nonce,
    associatedData(context),
  ).encrypt(utf8ToBytes(JSON.stringify(content)));
  const envelope = new Uint8Array(1 + NONCE_LENGTH + sealed.length);
  envelope[0] = VERSION;
  envelope.set(nonce, 1);
  envelope.set(sealed, 1 + NONCE_LENGTH);
  return envelope;
}

/** Throws on a wrong key, another context or a changed byte. */
export function decryptItem(
  envelope: Uint8Array,
  accountKey: Uint8Array,
  context: ItemContext,
): ItemContent {
  if (envelope.length < 1 + NONCE_LENGTH || envelope[0] !== VERSION) {
    throw new Error("Unknown or damaged sync entry");
  }
  const plain = xchacha20poly1305(
    deriveKey(accountKey, "tabbymail/items/v1"),
    envelope.subarray(1, 1 + NONCE_LENGTH),
    associatedData(context),
  ).decrypt(envelope.subarray(1 + NONCE_LENGTH));
  const content: unknown = JSON.parse(new TextDecoder().decode(plain));
  if (
    typeof content !== "object" ||
    content === null ||
    typeof (content as { schema?: unknown }).schema !== "number"
  ) {
    throw new Error("Sync entry without a schema");
  }
  return content as ItemContent;
}

function asUuid(bytes: Uint8Array): string {
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** First 16 bytes of HMAC-SHA256(HKDF(accountKey, "tabbymail/setting-id/v1"), utf8(key)) as 8-4-4-4-12 hex. */
export function settingItemId(accountKey: Uint8Array, key: string): string {
  const mac = hmac(
    sha256,
    deriveKey(accountKey, "tabbymail/setting-id/v1"),
    utf8ToBytes(key),
  );
  return asUuid(mac.subarray(0, 16));
}

/** A random item id (UUID v4). */
export function newItemId(): string {
  return crypto.randomUUID();
}
