import type { Language } from "@tabbymail/core/api-types";
import type { MailMessage } from "./types.js";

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
