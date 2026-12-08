import type { Messages } from "../types.js";

// Account setup and sign-in of the web interface (approved draft texts).
export const en = {
  product: "Tabbymail",
  userName: "User name",
  password: "Password",
  newPassword: "New password",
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
  confirmAddress: {
    title: "Confirm contact address",
    doneTitle: "Contact address confirmed",
    doneText:
      "From now on, mail from Tabbymail goes to {{address}}. The previous address was told about the change.",
    toAccount: "Go to My account",
    expiredTitle: "Link no longer valid",
    expiredText:
      "The link is older than 24 hours or was already used. Change the contact address again in My account to get a new link.",
  },
  forgot: {
    title: "Forgot password",
    requestIntro:
      "A link to reset the password is sent to the contact address of the account.",
    send: "Send link",
    sentTitle: "Link sent",
    sentText:
      "If the account exists, a link is on its way to its contact address. The link works once and for 1 hour.",
    resetTitle: "Choose a new password",
    withCodeIntro:
      "With the recovery code all mail settings, signatures and keys stay as they are. If the second factor is on, a new one is connected at the next sign-in.",
    reset: "Set new password",
    noCode: "I don't have the recovery code",
    withoutCodeTitle: "Reset without recovery code",
    withoutCodeText:
      "Without the recovery code the account starts empty. The devices that are signed in pause until the new password is typed on one of them; the first one then brings its data back.",
    haveCode: "I have the recovery code",
    resetEmpty: "Reset and start empty",
    confirmTitle: "Reset without recovery code?",
    lost1:
      "Mailbox settings, signatures and keys stored on the Tabbymail server",
    lost2:
      "Data that exists only on the Tabbymail server and on no device that is signed in",
    doneTitle: "New password set",
    doneText:
      "All other sessions were ended. This is your new recovery code; the old one no longer works.",
    toSignIn: "Go to sign-in",
    expiredTitle: "Link no longer valid",
    expiredText:
      "The link is older than 1 hour or was already used. Request a new one.",
    again: "Request a new link",
  },
} as const;

export const de: Messages<typeof en> = {
  product: "Tabbymail",
  userName: "Benutzername",
  password: "Passwort",
  newPassword: "Neues Passwort",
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
  confirmAddress: {
    title: "Kontaktadresse bestätigen",
    doneTitle: "Kontaktadresse bestätigt",
    doneText:
      "Mails von Tabbymail gehen ab jetzt an {{address}}. Die bisherige Adresse wurde über die Änderung informiert.",
    toAccount: "Zu Mein Konto",
    expiredTitle: "Link nicht mehr gültig",
    expiredText:
      "Der Link ist älter als 24 Stunden oder wurde schon benutzt. Für einen neuen Link die Kontaktadresse in Mein Konto noch einmal ändern.",
  },
  forgot: {
    title: "Passwort vergessen",
    requestIntro:
      "Ein Link zum Zurücksetzen des Passworts wird an die Kontaktadresse des Kontos gesendet.",
    send: "Link senden",
    sentTitle: "Link gesendet",
    sentText:
      "Falls das Konto existiert, ist ein Link an seine Kontaktadresse unterwegs. Der Link funktioniert einmal und 1 Stunde lang.",
    resetTitle: "Neues Passwort wählen",
    withCodeIntro:
      "Mit dem Wiederherstellungscode bleiben alle Mail-Einstellungen, Signaturen und Schlüssel erhalten. Ist der zweite Faktor an, wird bei der nächsten Anmeldung ein neuer verbunden.",
    reset: "Neues Passwort setzen",
    noCode: "Wiederherstellungscode nicht zur Hand",
    withoutCodeTitle: "Zurücksetzen ohne Wiederherstellungscode",
    withoutCodeText:
      "Ohne Wiederherstellungscode beginnt das Konto leer. Angemeldete Geräte pausieren, bis auf einem von ihnen das neue Passwort eingegeben wird; das erste bringt dann seine Daten zurück.",
    haveCode: "Wiederherstellungscode ist vorhanden",
    resetEmpty: "Zurücksetzen und leer beginnen",
    confirmTitle: "Ohne Wiederherstellungscode zurücksetzen?",
    lost1:
      "Auf dem Tabbymail Server gespeicherte Postfach-Einstellungen, Signaturen und Schlüssel",
    lost2:
      "Daten, die nur auf dem Tabbymail Server liegen und auf keinem angemeldeten Gerät",
    doneTitle: "Neues Passwort gesetzt",
    doneText:
      "Alle anderen Sitzungen wurden beendet. Das ist der neue Wiederherstellungscode; der alte gilt nicht mehr.",
    toSignIn: "Zur Anmeldung",
    expiredTitle: "Link nicht mehr gültig",
    expiredText:
      "Der Link ist älter als 1 Stunde oder wurde schon benutzt. Bitte einen neuen anfordern.",
    again: "Neuen Link anfordern",
  },
};
