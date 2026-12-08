import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import type {
  AccountKeys,
  DeviceInfo,
  DeviceSessionResponse,
  RegisterDeviceRequest,
  RegisterDeviceResponse,
} from "@tabbymail/core/api-types";
import type { FastifyRequest } from "fastify";
import type { Kysely } from "kysely";
import type { AccountRow, DatabaseSchema } from "./db.js";
import type { SignInLimits } from "./rate-limit.js";
import { kdfOf, verifySignIn } from "./sign-in.js";
import { AccountError, type Clock } from "./types.js";

/** The device of a request that passed `requireDevice`. */
export interface AuthenticatedDevice {
  id: string;
  accountId: string;
  state: "active" | "paused";
}

declare module "fastify" {
  interface FastifyRequest {
    /** Set by `requireDevice` for a device that may be served. */
    device: AuthenticatedDevice | null;
  }
}

export type DeviceRefusal =
  "unknown_device" | "device_locked" | "account_deactivated";

/** A device request counts as contact at most once in this interval. */
const CONTACT_INTERVAL_MS = 60_000;

const REFUSALS: Record<DeviceRefusal, () => AccountError> = {
  unknown_device: () =>
    new AccountError(401, "unknown_device", "The device is not known"),
  device_locked: () =>
    new AccountError(403, "device_locked", "The device was removed"),
  account_deactivated: () =>
    new AccountError(403, "account_deactivated", "The account is deactivated"),
};

function sha256(bytes: Uint8Array): Uint8Array {
  return createHash("sha256").update(bytes).digest();
}

function b64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

/** The device row of an id with the state of its account. */
function findDevice(db: Kysely<DatabaseSchema>, deviceId: string) {
  return db
    .selectFrom("devices")
    .innerJoin("accounts", "accounts.id", "devices.account_id")
    .select([
      "devices.id",
      "devices.account_id",
      "devices.credential_hash",
      "devices.state",
      "devices.last_contact",
      "accounts.state as account_state",
    ])
    .where("devices.id", "=", deviceId)
    .executeTakeFirst();
}

function refusalOf(row: {
  state: string;
  account_state: string;
}): DeviceRefusal | null {
  if (row.state === "locked") return "device_locked";
  if (row.account_state !== "active") return "account_deactivated";
  return null;
}

/** Counts as the device's contact at most once a minute. */
async function touchContact(
  deps: { db: Kysely<DatabaseSchema>; clock: Clock },
  row: { id: string; last_contact: number },
): Promise<void> {
  const now = deps.clock.now();
  if (now - row.last_contact < CONTACT_INTERVAL_MS) return;
  await deps.db
    .updateTable("devices")
    .set({ last_contact: now })
    .where("id", "=", row.id)
    .execute();
}

/**
 * Why a device may no longer be served, or null; a device that may be
 * served gets its contact touched like by a request (an open event stream).
 */
export async function serveDevice(
  deps: { db: Kysely<DatabaseSchema>; clock: Clock },
  deviceId: string,
): Promise<DeviceRefusal | null> {
  const row = await findDevice(deps.db, deviceId);
  if (!row) return "unknown_device";
  const refusal = refusalOf(row);
  if (refusal === null) await touchContact(deps, row);
  return refusal;
}

/** Why a device may no longer be served, or null. */
export async function deviceRefusal(
  db: Kysely<DatabaseSchema>,
  deviceId: string,
): Promise<DeviceRefusal | null> {
  const row = await findDevice(db, deviceId);
  return row ? refusalOf(row) : "unknown_device";
}

/**
 * A preHandler hook: the request carries `Authorization: Bearer
 * <deviceId>.<credential>` of a device that may be served; checked in the
 * order 401 `unknown_device`, 403 `device_locked`, 403
 * `account_deactivated`. Touches the last contact at most once a minute.
 */
export function requireDevice(deps: {
  db: Kysely<DatabaseSchema>;
  clock: Clock;
}) {
  const { db, clock } = deps;
  return async (request: FastifyRequest): Promise<void> => {
    const match = /^Bearer ([^.\s]+)\.(\S+)$/.exec(
      request.headers.authorization ?? "",
    );
    const row = match ? await findDevice(db, match[1] ?? "") : undefined;
    const presented = sha256(Buffer.from(match?.[2] ?? "", "base64url"));
    if (
      !row ||
      row.credential_hash.length !== presented.length ||
      !timingSafeEqual(row.credential_hash, presented)
    ) {
      throw REFUSALS.unknown_device();
    }
    const refusal = refusalOf(row);
    if (refusal) throw REFUSALS[refusal]();
    await touchContact({ db, clock }, row);
    request.device = {
      id: row.id,
      accountId: row.account_id,
      state: row.state === "paused" ? "paused" : "active",
    };
  };
}

/** The keys of a set-up account as a device gets them. */
export function accountKeys(account: AccountRow): AccountKeys {
  const kdf = kdfOf(account);
  if (
    !kdf ||
    !account.wrapped_account_key ||
    !account.offline_public_key ||
    !account.sharing_public_key ||
    !account.wrapped_sharing_private_key
  ) {
    throw new Error(`Account ${account.id} has no keys`);
  }
  return {
    kdf,
    wrappedAccountKey: b64url(account.wrapped_account_key),
    keyGeneration: account.key_generation,
    offlinePublicKey: b64url(account.offline_public_key),
    sharingPublicKey: b64url(account.sharing_public_key),
    wrappedSharingPrivateKey: b64url(account.wrapped_sharing_private_key),
  };
}

export interface Devices {
  /**
   * Registers a device after a sign-in from `address`; 400
   * `unknown_client_kind` for a kind without password sign-in, otherwise
   * the errors of the sign-in.
   */
  register(
    input: RegisterDeviceRequest,
    address: string,
  ): Promise<RegisterDeviceResponse>;
  /** What an authenticated device gets from `GET /device/session`. */
  session(device: AuthenticatedDevice): Promise<DeviceSessionResponse>;
  /** The account's devices that are not locked, newest last contact first. */
  listForAccount(accountId: string): Promise<DeviceInfo[]>;
  /**
   * Locks a device of the account; 404 `not_found` for an unknown device or
   * one of another account; a locked device stays as it is.
   */
  lock(accountId: string, deviceId: string): Promise<void>;
}

export function createDevices(deps: {
  db: Kysely<DatabaseSchema>;
  clock: Clock;
  limits: SignInLimits;
}): Devices {
  const { db, clock, limits } = deps;
  return {
    async register(input, address) {
      const client = await db
        .selectFrom("clients")
        .select("id")
        .where("kind", "=", input.kind)
        .where("sign_in_method", "=", "password")
        .executeTakeFirst();
      if (!client) {
        throw new AccountError(
          400,
          "unknown_client_kind",
          "This kind of client cannot register here",
        );
      }
      const account = await verifySignIn(
        { db, limits },
        { username: input.username, authKey: input.authKey, address },
      );
      const keys = accountKeys(account);
      const deviceId = randomUUID();
      const credential = randomBytes(32);
      const now = clock.now();
      await db
        .insertInto("devices")
        .values({
          id: deviceId,
          account_id: account.id,
          client_id: client.id,
          name: input.name,
          credential_hash: sha256(credential),
          device_key: Buffer.from(input.deviceKey, "base64url"),
          state: "active",
          first_sign_in: now,
          last_contact: now,
        })
        .execute();
      return {
        deviceId,
        credential: b64url(credential),
        accountId: account.id,
        keys,
      };
    },

    async session(device) {
      const row = await db
        .selectFrom("devices")
        .innerJoin("accounts", "accounts.id", "devices.account_id")
        .select("devices.device_key")
        .selectAll("accounts")
        .where("devices.id", "=", device.id)
        .executeTakeFirstOrThrow();
      const keys = accountKeys(row);
      return {
        state: device.state,
        accountId: device.accountId,
        deviceKey: b64url(row.device_key),
        kdf: keys.kdf,
        offlinePublicKey: keys.offlinePublicKey,
        keyGeneration: keys.keyGeneration,
        revision: row.sync_revision,
      };
    },

    async listForAccount(accountId) {
      const rows = await db
        .selectFrom("devices")
        .innerJoin("clients", "clients.id", "devices.client_id")
        .select([
          "devices.id",
          "devices.name",
          "clients.kind",
          "devices.first_sign_in",
          "devices.last_contact",
        ])
        .where("devices.account_id", "=", accountId)
        .where("devices.state", "!=", "locked")
        .orderBy("devices.last_contact", "desc")
        .execute();
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        kind: row.kind,
        firstSignIn: new Date(row.first_sign_in).toISOString(),
        lastContact: new Date(row.last_contact).toISOString(),
      }));
    },

    async lock(accountId, deviceId) {
      const row = await db
        .selectFrom("devices")
        .select("state")
        .where("id", "=", deviceId)
        .where("account_id", "=", accountId)
        .executeTakeFirst();
      if (!row) {
        throw new AccountError(404, "not_found", "No such device");
      }
      if (row.state === "locked") return;
      await db
        .updateTable("devices")
        .set({ state: "locked" })
        .where("id", "=", deviceId)
        .execute();
    },
  };
}
