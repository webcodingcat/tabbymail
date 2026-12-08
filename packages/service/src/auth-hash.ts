import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { argon2id } from "hash-wasm";

// The authKey is already the output of a slow KDF on the client, so the
// service hashes it again at a lower cost.
const COST = { memorySize: 19456, iterations: 2, parallelism: 1 };
const HASH_LENGTH = 32;
const SALT_LENGTH = 16;

function b64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64").replace(/=+$/, "");
}

async function compute(
  authKey: Uint8Array,
  salt: Uint8Array,
  cost: typeof COST,
): Promise<Uint8Array> {
  return argon2id({
    password: authKey,
    salt,
    ...cost,
    hashLength: HASH_LENGTH,
    outputType: "binary",
  });
}

/** Argon2id hash of an authKey in the PHC string format. */
export async function hashAuthKey(authKey: Uint8Array): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const hash = await compute(authKey, salt, COST);
  const { memorySize: m, iterations: t, parallelism: p } = COST;
  return `$argon2id$v=19$m=${m},t=${t},p=${p}$${b64(salt)}$${b64(hash)}`;
}

/** Whether `authKey` matches the stored hash; compared in constant time. */
export async function verifyAuthKey(
  encoded: string,
  authKey: Uint8Array,
): Promise<boolean> {
  const match =
    /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(
      encoded,
    );
  if (!match) return false;
  const [, m, t, p, salt, hash] = match as unknown as string[];
  const expected = Buffer.from(hash ?? "", "base64");
  const actual = await compute(authKey, Buffer.from(salt ?? "", "base64"), {
    memorySize: Number(m),
    iterations: Number(t),
    parallelism: Number(p),
  });
  return (
    expected.length === actual.length &&
    timingSafeEqual(expected, Buffer.from(actual))
  );
}

let dummyHash: Promise<string> | undefined;

/**
 * Spends the time of a verification for a name without an account, so
 * the answer for an unknown name takes as long as for a wrong key.
 */
export async function dummyVerify(authKey: Uint8Array): Promise<void> {
  dummyHash ??= hashAuthKey(randomBytes(32));
  await verifyAuthKey(await dummyHash, authKey);
}

/** The stable fake KDF salt of a name without an account. */
export function fakeSalt(secretKey: Uint8Array, username: string): Uint8Array {
  return createHmac("sha256", secretKey)
    .update(username.toLowerCase(), "utf8")
    .digest();
}
