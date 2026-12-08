import type { Language } from "@tabbymail/core/api-types";
import type { MailMessage } from "./types.js";
import type { NotificationKind } from "./notifications.js";

const INVITATION_TEXTS: Record<
  Language,
  {
    subject: string;
    text: (username: string, link: string) => string;
  }
> = {
  en: {
    subject: "Invitation to Tabbymail",
    text: (username, link) =>
      [
        "Hello,",
        "",
        `this is an invitation to Tabbymail with the user name ${username}.`,
        "Open this link to set up the account:",
        "",
        link,
        "",
        "The link works once and for 7 days.",
      ].join("\n"),
  },
  de: {
    subject: "Einladung zu Tabbymail",
    text: (username, link) =>
      [
        "Hallo,",
        "",
        `dies ist eine Einladung zu Tabbymail mit dem Benutzernamen ${username}.`,
        "Über diesen Link wird das Konto eingerichtet:",
        "",
        link,
        "",
        "Der Link funktioniert einmal und 7 Tage lang.",
      ].join("\n"),
  },
};

/** The invitation mail in the given language, without its recipient. */
export function invitationMail(
  language: Language,
  username: string,
  link: string,
): Omit<MailMessage, "to"> {
  const texts = INVITATION_TEXTS[language];
  return { subject: texts.subject, text: texts.text(username, link) };
}

const RESET_LINK_TEXTS: Record<
  Language,
  { subject: string; text: (username: string, link: string) => string }
> = {
  en: {
    subject: "Reset the Tabbymail password",
    text: (username, link) =>
      [
        "Hello,",
        "",
        `a reset of the password was requested for the Tabbymail account ${username}.`,
        "Open this link to set a new password:",
        "",
        link,
        "",
        "The link works once and for 1 hour.",
        "If the reset was not requested by you, this mail can be ignored; the password stays as it is.",
      ].join("\n"),
  },
  de: {
    subject: "Tabbymail-Passwort zurücksetzen",
    text: (username, link) =>
      [
        "Hallo,",
        "",
        `für das Tabbymail-Konto ${username} wurde das Zurücksetzen des Passworts angefordert.`,
        "Über diesen Link wird ein neues Passwort festgelegt:",
        "",
        link,
        "",
        "Der Link funktioniert einmal und 1 Stunde lang.",
        "Wurde das Zurücksetzen nicht selbst angefordert, kann diese Mail ignoriert werden; das Passwort bleibt unverändert.",
      ].join("\n"),
  },
};

/** The mail with a password reset link, without its recipient. */
export function resetLinkMail(
  language: Language,
  username: string,
  link: string,
): Omit<MailMessage, "to"> {
  const texts = RESET_LINK_TEXTS[language];
  return { subject: texts.subject, text: texts.text(username, link) };
}

const ADDRESS_CONFIRMATION_TEXTS: Record<
  Language,
  { subject: string; text: (username: string, link: string) => string }
> = {
  en: {
    subject: "Confirm the new Tabbymail contact address",
    text: (username, link) =>
      [
        "Hello,",
        "",
        `this address was entered as the new contact address of the Tabbymail account ${username}.`,
        "Open this link to confirm it:",
        "",
        link,
        "",
        "The link works once and for 24 hours.",
        "If the change was not made by you, this mail can be ignored.",
      ].join("\n"),
  },
  de: {
    subject: "Neue Tabbymail-Kontaktadresse bestätigen",
    text: (username, link) =>
      [
        "Hallo,",
        "",
        `diese Adresse wurde als neue Kontaktadresse des Tabbymail-Kontos ${username} eingetragen.`,
        "Über diesen Link wird sie bestätigt:",
        "",
        link,
        "",
        "Der Link funktioniert einmal und 24 Stunden lang.",
        "Wurde die Änderung nicht selbst vorgenommen, kann diese Mail ignoriert werden.",
      ].join("\n"),
  },
};

/** The mail confirming a new contact address, without its recipient. */
export function addressConfirmationMail(
  language: Language,
  username: string,
  link: string,
): Omit<MailMessage, "to"> {
  const texts = ADDRESS_CONFIRMATION_TEXTS[language];
  return { subject: texts.subject, text: texts.text(username, link) };
}

interface NotificationFacts {
  username: string;
  at: Date;
  newAddress?: string;
}

interface NotificationTexts {
  subject: string;
  /** What happened, as a sentence. */
  what: (facts: NotificationFacts) => string;
}

const NOTIFICATION_TEXTS: Record<
  Language,
  {
    hello: string;
    when: (at: string) => string;
    notYou: string;
    kinds: Record<NotificationKind, NotificationTexts>;
  }
> = {
  en: {
    hello: "Hello,",
    when: (at) => `This happened on ${at}.`,
    notYou:
      "If this was not you, contact the administrator of the service at once.",
    kinds: {
      passwordChanged: {
        subject: "Tabbymail password changed",
        what: ({ username }) =>
          `the password of the Tabbymail account ${username} was changed.`,
      },
      secondFactorOff: {
        subject: "Tabbymail second factor switched off",
        what: ({ username }) =>
          `the second factor of the Tabbymail account ${username} was switched off.`,
      },
      recoverySignIn: {
        subject: "Tabbymail sign-in with the recovery code",
        what: ({ username }) =>
          `someone signed in to the Tabbymail account ${username} with the recovery code.`,
      },
      resetWithCode: {
        subject: "Tabbymail password reset",
        what: ({ username }) =>
          `the password of the Tabbymail account ${username} was reset with the recovery code.`,
      },
      resetWithoutCode: {
        subject: "Tabbymail password reset, data removed",
        what: ({ username }) =>
          `the password of the Tabbymail account ${username} was reset without the recovery code; the synced data was removed and the devices are paused.`,
      },
      contactAddressChanged: {
        subject: "Tabbymail contact address changed",
        what: ({ username, newAddress }) =>
          `the contact address of the Tabbymail account ${username} was changed${
            newAddress ? ` to ${newAddress}` : ""
          }. This address gets no more mail from the service.`,
      },
    },
  },
  de: {
    hello: "Hallo,",
    when: (at) => `Das geschah am ${at}.`,
    notYou:
      "Falls das nicht selbst geschehen ist, bitte sofort die Verwaltung des Dienstes benachrichtigen.",
    kinds: {
      passwordChanged: {
        subject: "Tabbymail-Passwort geändert",
        what: ({ username }) =>
          `das Passwort des Tabbymail-Kontos ${username} wurde geändert.`,
      },
      secondFactorOff: {
        subject: "Zweiter Faktor bei Tabbymail ausgeschaltet",
        what: ({ username }) =>
          `der zweite Faktor des Tabbymail-Kontos ${username} wurde ausgeschaltet.`,
      },
      recoverySignIn: {
        subject: "Tabbymail-Anmeldung mit dem Wiederherstellungscode",
        what: ({ username }) =>
          `beim Tabbymail-Konto ${username} fand eine Anmeldung mit dem Wiederherstellungscode statt.`,
      },
      resetWithCode: {
        subject: "Tabbymail-Passwort zurückgesetzt",
        what: ({ username }) =>
          `das Passwort des Tabbymail-Kontos ${username} wurde mit dem Wiederherstellungscode zurückgesetzt.`,
      },
      resetWithoutCode: {
        subject: "Tabbymail-Passwort zurückgesetzt, Daten entfernt",
        what: ({ username }) =>
          `das Passwort des Tabbymail-Kontos ${username} wurde ohne den Wiederherstellungscode zurückgesetzt; die synchronisierten Daten wurden entfernt und die Geräte pausiert.`,
      },
      contactAddressChanged: {
        subject: "Tabbymail-Kontaktadresse geändert",
        what: ({ username, newAddress }) =>
          `die Kontaktadresse des Tabbymail-Kontos ${username} wurde${
            newAddress ? ` auf ${newAddress}` : ""
          } geändert. An diese Adresse sendet der Dienst keine Mail mehr.`,
      },
    },
  },
};

/** A time in UTC as `YYYY-MM-DD HH:MM UTC`, the same in both languages. */
function formatAt(at: Date): string {
  const iso = at.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/**
 * A notification about a change to the account, without its recipient:
 * what happened, when, and what to do if it was not the user. It holds
 * no link.
 */
export function notificationMail(
  language: Language,
  kind: NotificationKind,
  facts: NotificationFacts,
): Omit<MailMessage, "to"> {
  const texts = NOTIFICATION_TEXTS[language];
  const kindTexts = texts.kinds[kind];
  return {
    subject: kindTexts.subject,
    text: [
      texts.hello,
      "",
      kindTexts.what(facts),
      texts.when(formatAt(facts.at)),
      "",
      texts.notYou,
    ].join("\n"),
  };
}
