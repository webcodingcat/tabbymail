import type { Kysely } from "kysely";
import type { DatabaseSchema } from "./db.js";
import { MailError } from "./mail.js";
import { notificationMail } from "./mail-texts.js";
import type { Clock, Mailer } from "./types.js";

export type NotificationKind =
  | "passwordChanged"
  | "secondFactorOff"
  | "recoverySignIn"
  | "resetWithCode"
  | "resetWithoutCode"
  | "contactAddressChanged";

export interface Notifier {
  /**
   * Mails the account's contact address (or `to`) in its language; a
   * failed hand-over is logged with its code only, never thrown.
   */
  notify(
    accountId: string,
    kind: NotificationKind,
    options?: { to?: string; newAddress?: string },
  ): Promise<void>;
}

/** Logged when the service has no mail server configured. */
const NO_MAILER = "mail_not_configured";

export function createNotifier(deps: {
  db: Kysely<DatabaseSchema>;
  mailer: Mailer | null;
  clock: Clock;
  log: (code: string) => void;
}): Notifier {
  return {
    async notify(accountId, kind, options = {}) {
      const { mailer } = deps;
      if (!mailer) {
        deps.log(NO_MAILER);
        return;
      }
      const account = await deps.db
        .selectFrom("accounts")
        .select(["username", "contact_address", "language"])
        .where("id", "=", accountId)
        .executeTakeFirst();
      if (!account) return;
      const message = notificationMail(account.language, kind, {
        username: account.username,
        at: new Date(deps.clock.now()),
        ...(options.newAddress !== undefined
          ? { newAddress: options.newAddress }
          : {}),
      });
      try {
        await mailer.send({
          to: options.to ?? account.contact_address,
          ...message,
        });
      } catch (error) {
        deps.log(error instanceof MailError ? error.code : "EUNKNOWN");
      }
    },
  };
}
