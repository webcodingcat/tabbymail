import { describe, expect, it } from "vitest";
import { createMailer } from "../src/index.ts";
import { MAIL_FROM, captureSmtp } from "./helpers.ts";

describe("mail", () => {
  describe("NOTE_01", () => {
    const cases: {
      name: string;
      credentials?: { user: string; password: string };
    }[] = [
      { name: "without a user" },
      {
        name: "with a user",
        credentials: { user: "mailer", password: "smtp-test-password" },
      },
    ];

    for (const testCase of cases) {
      it(testCase.name, async () => {
        const capture = await captureSmtp(testCase.credentials);
        const mailer = createMailer(capture.config, MAIL_FROM);

        await mailer.send({
          to: "alice@example.org",
          subject: "Test subject",
          text: "Test body",
        });

        const [mail] = await capture.waitForMail(1);
        expect(mail?.from).toBe("tabbymail@example.org");
        expect(mail?.to).toEqual(["alice@example.org"]);
        expect(mail?.headers.get("from")).toContain("tabbymail@example.org");
        expect(mail?.subject).toBe("Test subject");
        expect(mail?.text).toContain("Test body");
        expect(mail?.user).toBe(testCase.credentials?.user);
      });
    }
  });
});
