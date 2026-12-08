import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { x25519 } from "@noble/curves/ed25519.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { randomBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { argon2id } from "hash-wasm";

export interface KdfParams {
  algorithm: "argon2id";
  memoryKiB: number;
  passes: number;
  parallelism: number;
  salt: Uint8Array;
}

export const DEFAULT_KDF: Omit<KdfParams, "salt"> = {
  algorithm: "argon2id",
  memoryKiB: 65536,
  passes: 3,
  parallelism: 1,
};

const SALT_LENGTH = 32;
const MASTER_LENGTH = 64;
const KEY_LENGTH = 32;

export function createSalt(): Uint8Array {
  return randomBytes(SALT_LENGTH);
}

export async function deriveMaster(
  password: string,
  kdf: KdfParams,
): Promise<Uint8Array> {
  return argon2id({
    password,
    salt: kdf.salt,
    memorySize: kdf.memoryKiB,
    iterations: kdf.passes,
    parallelism: kdf.parallelism,
    hashLength: MASTER_LENGTH,
    outputType: "binary",
  });
}

function derive(master: Uint8Array, label: string): Uint8Array {
  return hkdf(sha256, master, undefined, utf8ToBytes(label), KEY_LENGTH);
}

export function splitMaster(master: Uint8Array): {
  authKey: Uint8Array;
  kek: Uint8Array;
  offlineSeed: Uint8Array;
} {
  return {
    authKey: derive(master, "tabbymail/auth/v1"),
    kek: derive(master, "tabbymail/kek/v1"),
    offlineSeed: derive(master, "tabbymail/offline/v1"),
  };
}

const WRAP_VERSION = 0x01;
const NONCE_LENGTH = 24;

/** 32 random bytes plus the X25519 sharing pair (private key 32 bytes). */
export function createAccountKeys(): {
  accountKey: Uint8Array;
  sharingPublicKey: Uint8Array;
  sharingPrivateKey: Uint8Array;
} {
  const sharingPrivateKey = randomBytes(KEY_LENGTH);
  return {
    accountKey: randomBytes(KEY_LENGTH),
    sharingPublicKey: x25519.getPublicKey(sharingPrivateKey),
    sharingPrivateKey,
  };
}

/** XChaCha20-Poly1305: 0x01 | nonce (24) | ciphertext and tag. */
export function wrapKey(key: Uint8Array, kek: Uint8Array): Uint8Array {
  const nonce = randomBytes(NONCE_LENGTH);
  const sealed = xchacha20poly1305(kek, nonce).encrypt(key);
  const wrapped = new Uint8Array(1 + NONCE_LENGTH + sealed.length);
  wrapped[0] = WRAP_VERSION;
  wrapped.set(nonce, 1);
  wrapped.set(sealed, 1 + NONCE_LENGTH);
  return wrapped;
}

/** Throws on a wrong kek or a changed byte. */
export function unwrapKey(wrapped: Uint8Array, kek: Uint8Array): Uint8Array {
  if (wrapped.length < 1 + NONCE_LENGTH || wrapped[0] !== WRAP_VERSION) {
    throw new Error("Unknown or damaged wrapped key");
  }
  const nonce = wrapped.subarray(1, 1 + NONCE_LENGTH);
  return xchacha20poly1305(kek, nonce).decrypt(
    wrapped.subarray(1 + NONCE_LENGTH),
  );
}

/** X25519 public key of the offline unlock pair. */
export function offlinePublicKey(offlineSeed: Uint8Array): Uint8Array {
  return x25519.getPublicKey(offlineSeed);
}
