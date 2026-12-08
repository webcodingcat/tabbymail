import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { randomBytes, utf8ToBytes } from "@noble/hashes/utils.js";

/** Base32 alphabet of RFC 4648. */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const CODE_BYTES = 20;
const CODE_LENGTH = 32;
const GROUP_LENGTH = 4;
const KEY_LENGTH = 32;

export class RecoveryCodeError extends Error {
  constructor() {
    super("A recovery code is 32 characters of A-Z and 2-7");
    this.name = "RecoveryCodeError";
  }
}

function encode(bytes: Uint8Array): string {
  let text = "";
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = ((buffer << 8) | byte) & 0xfff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      text += ALPHABET[(buffer >> bits) & 31];
    }
  }
  return text;
}

function groups(code: string): string[] {
  const result: string[] = [];
  for (let i = 0; i < code.length; i += GROUP_LENGTH) {
    result.push(code.slice(i, i + GROUP_LENGTH));
  }
  return result;
}

export const recoveryCode = {
  /** 160 random bits as 32 Base32 characters (A-Z, 2-7), no separators. */
  generate(): string {
    return encode(randomBytes(CODE_BYTES));
  },

  /** Ignores case, spaces and dashes; throws RecoveryCodeError if not 32 valid characters. */
  parse(text: string): Uint8Array {
    const code = text.replace(/[\s-]/g, "").toUpperCase();
    if (code.length !== CODE_LENGTH) throw new RecoveryCodeError();
    const bytes = new Uint8Array(CODE_BYTES);
    let buffer = 0;
    let bits = 0;
    let index = 0;
    for (const char of code) {
      const value = ALPHABET.indexOf(char);
      if (value < 0) throw new RecoveryCodeError();
      buffer = ((buffer << 5) | value) & 0xfff;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes[index++] = (buffer >> bits) & 0xff;
      }
    }
    return bytes;
  },

  /** "ABCD EFGH ..." – groups of four separated by single spaces. */
  format(code: string): string {
    return groups(code).join(" ");
  },

  /** The last group of four (what the user types to confirm). */
  lastGroup(code: string): string {
    return groups(code).at(-1) ?? "";
  },

  /** HKDF-SHA256 over the 20 bytes, no salt, labels tabbymail/recovery-kek/v1 and tabbymail/recovery-proof/v1. */
  derive(bytes: Uint8Array): {
    recoveryKek: Uint8Array;
    recoveryProof: Uint8Array;
  } {
    return {
      recoveryKek: hkdf(
        sha256,
        bytes,
        undefined,
        utf8ToBytes("tabbymail/recovery-kek/v1"),
        KEY_LENGTH,
      ),
      recoveryProof: hkdf(
        sha256,
        bytes,
        undefined,
        utf8ToBytes("tabbymail/recovery-proof/v1"),
        KEY_LENGTH,
      ),
    };
  },
};
