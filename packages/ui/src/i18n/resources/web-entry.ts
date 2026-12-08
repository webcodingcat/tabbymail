import type { Messages } from "../types.js";

// Account setup and sign-in of the web interface (approved draft texts).
export const en = {
  product: "Tabbymail",
  userName: "User name",
  password: "Password",
  repeatPassword: "Repeat password",
  passwordTooShort: "The password needs at least 10 characters.",
  passwordsDiffer: "The two passwords are not the same. Type them again.",
  failed: "Something went wrong. Try again later.",
  unreachable:
    "The Tabbymail server cannot be reached. Check the connection and try again.",
  setup: {
    title: "Set up your account",
    intro: "Choose a password for the account {{userName}}.",
    validity: "This invitation is valid until {{date}}.",
    submit: "Create account",
    codeTitle: "Save your recovery code",
    codeIntro:
      "If the password is forgotten, this code keeps all mail settings, signatures and keys. It is shown only now.",
    saved: "I have saved the recovery code somewhere safe.",
    lastGroup: "Last group of the code",
    lastGroupHint: "Type the last four characters to confirm.",
    lastGroupWrong:
      "These are not the last four characters of the code. Look at the code again.",
    finish: "Finish",
    expiredTitle: "Invitation no longer valid",
    expiredText:
      "The invitation was already used or is older than 7 days. Ask your administrator for a new one.",
  },
  signIn: {
    title: "Sign in",
    submit: "Sign in",
    wrong: "User name or password is wrong. Check both and try again.",
    deactivated:
      "This account is deactivated. Ask your administrator to reactivate it.",
    tooManyAttempts: "Too many attempts, try again later.",
    sessionEnded: "Your session has ended. Sign in again.",
  },
} as const;

export const de: Messages<typeof en> = {
  product: "Tabbymail",
  userName: "Benutzername",
  password: "Passwort",
  repeatPassword: "Passwort wiederholen",
  passwordTooShort: "Das Passwort braucht mindestens 10 Zeichen.",
  passwordsDiffer:
    "Die beiden Passwörter sind nicht gleich. Bitte noch einmal eingeben.",
  failed: "Etwas ist schiefgegangen. Bitte später noch einmal versuchen.",
  unreachable:
    "Der Tabbymail Server ist nicht erreichbar. Verbindung prüfen und noch einmal versuchen.",
  setup: {
    title: "Konto einrichten",
    intro: "Passwort für das Konto {{userName}} wählen.",
    validity: "Diese Einladung gilt bis {{date}}.",
    submit: "Konto anlegen",
    codeTitle: "Wiederherstellungscode sichern",
    codeIntro:
      "Falls das Passwort vergessen wird, erhält dieser Code alle Mail-Einstellungen, Signaturen und Schlüssel. Er wird nur jetzt angezeigt.",
    saved: "Der Wiederherstellungscode ist sicher aufbewahrt.",
    lastGroup: "Letzte Gruppe des Codes",
    lastGroupHint: "Zur Bestätigung die letzten vier Zeichen eingeben.",
    lastGroupWrong:
      "Das sind nicht die letzten vier Zeichen des Codes. Bitte den Code noch einmal ansehen.",
    finish: "Fertig",
    expiredTitle: "Einladung nicht mehr gültig",
    expiredText:
      "Die Einladung wurde schon benutzt oder ist älter als 7 Tage. Eine neue Einladung gibt es beim Administrator.",
  },
  signIn: {
    title: "Anmelden",
    submit: "Anmelden",
    wrong:
      "Benutzername oder Passwort ist falsch. Beides prüfen und noch einmal versuchen.",
    deactivated:
      "Dieses Konto ist deaktiviert. Der Administrator kann es reaktivieren.",
    tooManyAttempts: "Zu viele Versuche, bitte später noch einmal versuchen.",
    sessionEnded: "Die Sitzung ist beendet. Bitte neu anmelden.",
  },
};
