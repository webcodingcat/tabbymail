import { describe, expect, it } from "vitest";
import { sql } from "kysely";
import type { AccountKeys } from "@tabbymail/core/api-types";
import {
  BASE_URL,
  DAY,
  MINUTE,
  TOTP_STEP_MS,
  acceptBody,
  authKeyFor,
  enableSecondFactor,
  expectError,
  kdfFor,
  memoryMailer,
  passwordChangeBody,
  recoveryCodeBody,
  recoveryProofFor,
  requestReset,
  startTestService,
  totpCode,
  wrongAuthKeyFor,
  type MemoryMailer,
  type Session,
  type TestService,
} from "./helpers.ts";
import { waitFor } from "../../testkit/src/deadline.ts";

const MAIL_DEADLINE_MS = 2_000;

async function keysOf(
  service: TestService,
  session: Session,
): Promise<AccountKeys> {
  const response = await service.api({
    method: "GET",
    path: "/me/keys",
    session,
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as AccountKeys;
}

async function contactAddressOf(
  service: TestService,
  session: Session,
): Promise<string> {
  const response = await service.api({ method: "GET", path: "/me", session });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { contactAddress: string }).contactAddress;
}

/** A sign-in attempt of alice; with a secret, the code of a fresh step. */
async function aliceLogin(
  service: TestService,
  authKey: string,
  secret: string | undefined,
): ReturnType<TestService["login"]> {
  if (secret === undefined) return service.login("alice", authKey);
  service.clock.advance(TOTP_STEP_MS);
  return service.login("alice", authKey, {
    totp: totpCode(secret, service.clock),
  });
}

function confirmToken(mail: { text: string } | undefined): string {
  const match = /\/confirm-address\/([A-Za-z0-9_-]+)/.exec(mail?.text ?? "");
  if (!match?.[1]) throw new Error("the mail holds no /confirm-address/ link");
  return match[1];
}

async function requestAddress(
  service: TestService,
  session: Session,
  address: string,
): Promise<ReturnType<TestService["api"]>> {
  return service.api({
    method: "POST",
    path: "/me/contact-address",
    session,
    body: { address },
  });
}

function confirmAddress(
  service: TestService,
  token: string,
): ReturnType<TestService["api"]> {
  return service.api({
    method: "POST",
    path: "/contact-address/confirm",
    body: { token },
  });
}

async function pendingAddressChanges(
  service: TestService,
  accountId: string,
): Promise<number> {
  const result = await sql<{ n: number }>`
    select count(*) as n from address_changes where account_id = ${accountId}
  `.execute(service.db);
  return Number(result.rows[0]?.n ?? 0);
}

describe("account", () => {
  describe("AUTH_05", () => {
    const cases: {
      name: string;
      factor: boolean;
      authKey: string;
      withCode: boolean;
      error?: { status: number; code: string };
    }[] = [
      {
        name: "right authKey",
        factor: false,
        authKey: authKeyFor("alice"),
        withCode: false,
      },
      {
        name: "right authKey and code",
        factor: true,
        authKey: authKeyFor("alice"),
        withCode: true,
      },
      {
        name: "wrong old authKey",
        factor: false,
        authKey: wrongAuthKeyFor("alice"),
        withCode: false,
        error: { status: 401, code: "invalid_credentials" },
      },
      {
        name: "missing code",
        factor: true,
        authKey: authKeyFor("alice"),
        withCode: false,
        error: { status: 401, code: "second_factor_required" },
      },
    ];

    it.each(cases)("$name", async ({ factor, authKey, withCode, error }) => {
      const service = await startTestService();
      await service.activeAccount("alice");
      const session = await service.signIn("alice");
      const secret = factor
        ? await enableSecondFactor(service, session)
        : undefined;
      const before = await keysOf(service, session);
      const body = passwordChangeBody("alice", "alice-next");

      const response = await service.api({
        method: "PUT",
        path: "/me/password",
        session,
        body: {
          ...body,
          authKey,
          ...(withCode && secret
            ? { totp: totpCode(secret, service.clock) }
            : {}),
        },
      });

      if (error) {
        expectError(response, error.status, error.code);
        expect(await keysOf(service, session)).toEqual(before);
        const old = await aliceLogin(service, authKeyFor("alice"), secret);
        expect(old.statusCode, old.body).toBe(200);
        expectError(
          await aliceLogin(service, authKeyFor("alice-next"), secret),
          401,
          "invalid_credentials",
        );
        return;
      }
      expect(response.statusCode, response.body).toBe(204);
      const next = await aliceLogin(service, authKeyFor("alice-next"), secret);
      expect(next.statusCode, next.body).toBe(200);
      expectError(
        await aliceLogin(service, authKeyFor("alice"), secret),
        401,
        "invalid_credentials",
      );
      const after = await keysOf(service, session);
      expect(after.kdf).toEqual(kdfFor("alice-next"));
      expect(after.wrappedAccountKey).toBe(body.wrappedAccountKey);
      expect(after.keyGeneration).toBe(before.keyGeneration);
    });
  });

  it("AUTH_09", async () => {
    const service = await startTestService();
    await service.activeAccount("alice");
    await service.activeAccount("bob");
    const changer = await service.signIn("alice");
    const other = await service.signIn("alice");
    const bob = await service.signIn("bob");

    const response = await service.api({
      method: "PUT",
      path: "/me/password",
      session: changer,
      body: passwordChangeBody("alice", "alice-next"),
    });
    expect(response.statusCode, response.body).toBe(204);

    expectError(
      await service.api({ method: "GET", path: "/me", session: other }),
      401,
      "not_signed_in",
    );
    const kept = await service.api({
      method: "GET",
      path: "/me",
      session: changer,
    });
    expect(kept.statusCode, kept.body).toBe(200);
    const bobs = await service.api({
      method: "GET",
      path: "/me",
      session: bob,
    });
    expect(bobs.statusCode, bobs.body).toBe(200);
  });

  it("REC_06", async () => {
    const service = await startTestService({ mailer: memoryMailer() });
    await service.activeAccount("alice");
    const session = await service.signIn("alice");
    const secret = await enableSecondFactor(service, session);
    const recoveryKey = (token: string, recoveryProof: string) =>
      service.api({
        method: "POST",
        path: `/password-reset/${token}/recovery-key`,
        body: { recoveryProof },
      });

    const wrong = await service.api({
      method: "PUT",
      path: "/me/recovery-code",
      session,
      body: {
        ...recoveryCodeBody("alice", "alice-next"),
        authKey: wrongAuthKeyFor("alice"),
        totp: totpCode(secret, service.clock),
      },
    });
    expectError(wrong, 401, "invalid_credentials");
    const first = await requestReset(service, "alice");
    const stillOld = await recoveryKey(first, recoveryProofFor("alice"));
    expect(stillOld.statusCode, stillOld.body).toBe(200);
    expect(stillOld.json()).toEqual({
      wrappedAccountKeyRecovery: acceptBody("alice").wrappedAccountKeyRecovery,
    });

    service.clock.advance(TOTP_STEP_MS);
    const body = recoveryCodeBody("alice", "alice-next");
    const changed = await service.api({
      method: "PUT",
      path: "/me/recovery-code",
      session,
      body: { ...body, totp: totpCode(secret, service.clock) },
    });
    expect(changed.statusCode, changed.body).toBe(204);

    const second = await requestReset(service, "alice");
    expectError(
      await recoveryKey(second, recoveryProofFor("alice")),
      401,
      "invalid_credentials",
    );
    const renewed = await recoveryKey(second, recoveryProofFor("alice-next"));
    expect(renewed.statusCode, renewed.body).toBe(200);
    expect(renewed.json()).toEqual({
      wrappedAccountKeyRecovery: body.wrappedAccountKeyRecovery,
    });
  });

  describe("ACC_08", () => {
    const NEW = "alice.new@example.org";
    const cases: {
      name: string;
      /** Runs after the first request; returns the token to confirm. */
      arrange: (
        service: TestService,
        session: Session,
        mailer: MemoryMailer,
        token: string,
      ) => Promise<string>;
      confirmed: boolean;
    }[] = [
      {
        name: "confirmed",
        arrange: (_service, _session, _mailer, token) => Promise.resolve(token),
        confirmed: true,
      },
      {
        name: "second confirm",
        arrange: async (service, _session, _mailer, token) => {
          const once = await confirmAddress(service, token);
          expect(once.statusCode, once.body).toBe(200);
          return token;
        },
        confirmed: false,
      },
      {
        name: "after 24 hours",
        arrange: (service, _session, _mailer, token) => {
          service.clock.advance(DAY + MINUTE);
          return Promise.resolve(token);
        },
        confirmed: false,
      },
      {
        name: "replaced by a newer request",
        arrange: async (service, session, mailer, token) => {
          const newer = await requestAddress(
            service,
            session,
            "alice.newer@example.org",
          );
          expect(newer.statusCode, newer.body).toBe(204);
          expect(mailer.messages).toHaveLength(2);
          return token;
        },
        confirmed: false,
      },
    ];

    it.each(cases)("$name", async ({ arrange, confirmed }) => {
      const mailer = memoryMailer();
      const service = await startTestService({ mailer });
      const alice = await service.activeAccount("alice");
      const session = await service.signIn("alice");
      // Only the mails of the address change count, not the invitation.
      mailer.messages.splice(0);

      const response = await requestAddress(service, session, NEW);
      expect(response.statusCode, response.body).toBe(204);
      expect(mailer.messages).toHaveLength(1);
      const [mail] = mailer.messages;
      expect(mail?.to).toBe(NEW);
      const token = confirmToken(mail);
      expect(mail?.text).toContain(`${BASE_URL}confirm-address/${token}`);
      expect(await contactAddressOf(service, session)).toBe(
        alice.contactAddress,
      );

      const used = await arrange(service, session, mailer, token);
      // A fresh session: the first one ends after 30 idle minutes.
      const reader = await service.signIn("alice");
      const before = await contactAddressOf(service, reader);
      const answer = await confirmAddress(service, used);

      if (confirmed) {
        expect(answer.statusCode, answer.body).toBe(200);
        expect(answer.json()).toEqual({ address: NEW });
        expect(await contactAddressOf(service, reader)).toBe(NEW);
      } else {
        expectError(answer, 404, "invalid_address_link");
        expect(await contactAddressOf(service, reader)).toBe(before);
      }
    });
  });

  describe("ACC_08_Refused", () => {
    const cases: {
      name: string;
      address: string;
      failing: boolean;
      status: number;
      code: string;
    }[] = [
      {
        name: "wrong form",
        address: "not an address",
        failing: false,
        status: 400,
        code: "invalid_address",
      },
      {
        name: "current address",
        address: "alice@example.org",
        failing: false,
        status: 400,
        code: "same_address",
      },
      {
        name: "mail server failing",
        address: "alice.new@example.org",
        failing: true,
        status: 503,
        code: "mail_unavailable",
      },
    ];

    it.each(cases)("$name", async ({ address, failing, status, code }) => {
      const mailer = memoryMailer({ failing });
      const service = await startTestService({ mailer });
      const alice = await service.activeAccount("alice");
      const session = await service.signIn("alice");
      mailer.messages.splice(0);

      expectError(
        await requestAddress(service, session, address),
        status,
        code,
      );

      expect(mailer.messages).toHaveLength(0);
      expect(await contactAddressOf(service, session)).toBe(
        alice.contactAddress,
      );
      expect(await pendingAddressChanges(service, alice.id)).toBe(0);
    });
  });

  it("ACC_12", async () => {
    const NEW = "alice.new@example.org";
    const mailer = memoryMailer();
    const service = await startTestService({ mailer });
    const alice = await service.activeAccount("alice");
    const session = await service.signIn("alice");
    mailer.messages.splice(0);
    const response = await requestAddress(service, session, NEW);
    expect(response.statusCode, response.body).toBe(204);
    const token = confirmToken(mailer.messages[0]);
    const before = mailer.messages.length;

    const answer = await confirmAddress(service, token);
    expect(answer.statusCode, answer.body).toBe(200);

    const toOld = () =>
      mailer.messages
        .slice(before)
        .filter((m) => m.to === alice.contactAddress);
    await waitFor(
      () => Promise.resolve(toOld().length > 0),
      MAIL_DEADLINE_MS,
      "no mail to the old address",
    );
    expect(toOld()).toHaveLength(1);
    const [notice] = toOld();
    const text = `${notice?.subject ?? ""}\n${notice?.text ?? ""}\n${notice?.html ?? ""}`;
    expect(text).toContain(NEW);
    expect(text).not.toMatch(/https?:\/\//i);
    expect(text).not.toContain(token);
  });
});
