import type { Messages } from "../types.js";

// Account setup and sign-in of the web interface (approved draft texts).
export const en = {
  product: "Tabbymail",
  userName: "User name",
  password: "Password",
  repeatPassword: "Repeat password",
  secondFactorCode: "Code from the authenticator app",
  recoveryCode: "Recovery code",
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
    forgot: "Forgot password?",
    secondFactorIntro: "Enter the current code from the authenticator app.",
    useRecovery: "No access to the authenticator app? Use the recovery code",
    recoveryIntro:
      "After signing in with the recovery code, a new recovery code is shown and a new authenticator app is connected before anything else.",
    useAuthenticator: "Use the code from the authenticator app",
    wrongCode: "The code is not right. Check it and try again.",
    recoveryNeeded:
      "The last sign-in with the recovery code was not finished. Sign in with the recovery code again.",
    newCodeTitle: "Save your new recovery code",
    newCodeIntro:
      "The recovery code you signed in with is replaced by this one. The old code works until the new one is saved.",
    continue: "Continue",
    connectTitle: "Connect a new second factor",
    connectText:
      "The old second factor has ended. Until a new one is connected, no device can sign in.",
    qr: "QR code",
    scan: "Scan the QR code with the authenticator app, or type the key:",
    connect: "Connect",
  },
} as const;

export const de: Messages<typeof en> = {
  product: "Tabbymail",
  userName: "Benutzername",
  password: "Passwort",
  repeatPassword: "Passwort wiederholen",
  secondFactorCode: "Code aus der Authenticator-App",
  recoveryCode: "Wiederherstellungscode",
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
    forgot: "Passwort vergessen?",
    secondFactorIntro: "Den aktuellen Code aus der Authenticator-App eingeben.",
    useRecovery:
      "Kein Zugriff auf die Authenticator-App? Den Wiederherstellungscode verwenden",
    recoveryIntro:
      "Nach der Anmeldung mit dem Wiederherstellungscode wird ein neuer Wiederherstellungscode angezeigt und vor allem anderen eine neue Authenticator-App verbunden.",
    useAuthenticator: "Den Code aus der Authenticator-App verwenden",
    wrongCode: "Der Code stimmt nicht. Bitte prüfen und noch einmal versuchen.",
    recoveryNeeded:
      "Die letzte Anmeldung mit dem Wiederherstellungscode wurde nicht abgeschlossen. Bitte noch einmal mit dem Wiederherstellungscode anmelden.",
    newCodeTitle: "Neuen Wiederherstellungscode sichern",
    newCodeIntro:
      "Der Wiederherstellungscode, mit dem die Anmeldung erfolgte, wird durch diesen ersetzt. Der alte Code gilt, bis der neue gesichert ist.",
    continue: "Weiter",
    connectTitle: "Neuen zweiten Faktor verbinden",
    connectText:
      "Der alte zweite Faktor ist beendet. Bis ein neuer verbunden ist, kann sich kein Gerät anmelden.",
    qr: "QR-Code",
    scan: "QR-Code mit der Authenticator-App scannen oder den Schlüssel eingeben:",
    connect: "Verbinden",
  },
};
