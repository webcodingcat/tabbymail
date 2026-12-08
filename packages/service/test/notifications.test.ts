import { describe, expect, it } from "vitest";
import type { Language } from "@tabbymail/core/api-types";
import {
  authKeyFor,
  completeBody,
  enableSecondFactor,
  memoryMailer,
  passwordChangeBody,
  recoveryProofFor,
  requestReset,
  sessionOf,
  startTestService,
  totpCode,
  type MemoryMailer,
  type TestService,
} from "./helpers.ts";
import { waitFor } from "../../testkit/src/deadline.ts";

const MAIL_DEADLINE_MS = 2_000;

async function changePassword(service: TestService): Promise<void> {
  const session = await service.signIn("alice");
  const response = await service.api({
    method: "PUT",
    path: "/me/password",
    session,
    body: passwordChangeBody("alice", "alice-next"),
  });
  expect(response.statusCode, response.body).toBe(204);
}

async function completeReset(
  service: TestService,
  mode: "keep" | "empty",
): Promise<() => Promise<void>> {
  const token = await requestReset(service, "alice");
  return async () => {
    const response = await service.api({
      method: "POST",
      path: `/password-reset/${token}/complete`,
      body: completeBody("alice", "alice-next", mode),
    });
    expect(response.statusCode, response.body).toBe(204);
  };
}

describe("notifications", () => {
  describe("NOTE_02", () => {
    const cases: {
      name: string;
      language: Language;
      /** Prepares the account and returns the action that notifies. */
      arrange: (service: TestService) => Promise<() => Promise<void>>;
      /** Only for the password change: words of the language and of the other. */
      words?: { expected: RegExp; foreign: RegExp };
    }[] = [
      {
        name: "password change",
        language: "en",
        arrange: (service) => Promise.resolve(() => changePassword(service)),
        words: { expected: /\bpassword\b/i, foreign: /passwort/i },
      },
      {
        name: "password change in German",
        language: "de",
        arrange: (service) => Promise.resolve(() => changePassword(service)),
        words: { expected: /passwort/i, foreign: /\bpassword\b/i },
      },
      {
        name: "switching off the factor",
        language: "en",
        arrange: async (service) => {
          const session = await service.signIn("alice");
          const secret = await enableSecondFactor(service, session);
          return async () => {
            const response = await service.api({
              method: "DELETE",
              path: "/me/totp",
              session,
              body: {
                authKey: authKeyFor("alice"),
                code: totpCode(secret, service.clock),
              },
            });
            expect(response.statusCode, response.body).toBe(204);
          };
        },
      },
      {
        name: "recovery sign-in",
        language: "en",
        arrange: async (service) => {
          const session = await service.signIn("alice");
          await enableSecondFactor(service, session);
          return async () => {
            sessionOf(
              await service.login("alice", authKeyFor("alice"), {
                recoveryProof: recoveryProofFor("alice"),
              }),
            );
          };
        },
      },
      {
        name: "reset in mode keep",
        language: "en",
        arrange: (service) => completeReset(service, "keep"),
      },
      {
        name: "reset in mode empty",
        language: "en",
        arrange: (service) => completeReset(service, "empty"),
      },
    ];

    it.each(cases)("$name", async ({ language, arrange, words }) => {
      const mailer: MemoryMailer = memoryMailer();
      const service = await startTestService({ mailer });
      const alice = await service.activeAccount("alice", { language });
      const act = await arrange(service);
      const before = mailer.messages.length;

      await act();

      const sent = () => mailer.messages.slice(before);
      await waitFor(
        () => Promise.resolve(sent().length > 0),
        MAIL_DEADLINE_MS,
        "no notification was sent",
      );
      expect(sent()).toHaveLength(1);
      const [mail] = sent();
      expect(mail?.to).toBe(alice.contactAddress);
      const text = `${mail?.subject ?? ""}\n${mail?.text ?? ""}`;
      expect(text).not.toMatch(/http/i);
      if (words) {
        expect(text).toMatch(words.expected);
        expect(text).not.toMatch(words.foreign);
      }
    });
  });

  it("NOTE_02_MailDown", async () => {
    const service = await startTestService({
      mailer: memoryMailer({ failing: true }),
    });
    await service.activeAccount("alice");

    await changePassword(service);

    const next = await service.login("alice", authKeyFor("alice-next"));
    expect(next.statusCode, next.body).toBe(200);
  });
});
