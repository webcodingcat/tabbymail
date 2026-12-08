import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { argon2id } from "hash-wasm";

// core uses no DOM or Node types; this is the one Web Crypto call it needs.
declare const crypto: {
  getRandomValues<T extends Uint8Array>(array: T): T;
};

export interface KdfParams {
  algorithm: "argon2id";
  memoryKiB: number;
  iterations: number;
  parallelism: number;
  salt: Uint8Array;
}

export const DEFAULT_KDF: Omit<KdfParams, "salt"> = {
  algorithm: "argon2id",
  memoryKiB: 65536,
  iterations: 3,
  parallelism: 1,
};

const SALT_LENGTH = 32;
const MASTER_LENGTH = 64;
const KEY_LENGTH = 32;

export function createSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
}

export async function deriveMaster(
  password: string,
  kdf: KdfParams,
): Promise<Uint8Array> {
  return argon2id({
    password,
    salt: kdf.salt,
    memorySize: kdf.memoryKiB,
    iterations: kdf.iterations,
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
