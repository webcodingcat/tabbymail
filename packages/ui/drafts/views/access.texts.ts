import type { Messages } from "../../src/i18n/index.js";

export const en = {
  signIn: {
    title: "Sign in",
    serviceAddress: "Service address",
    serviceAddressHint: "The address your administrator gave you.",
    userName: "User name",
    password: "Tabbymail password",
    secondFactor: "Second factor",
    secondFactorHint:
      "Only if it is switched on: the code from the authenticator app or a recovery code.",
    submit: "Sign in",
    errorTitle: "Sign-in failed",
    error:
      "The user name, the password or the code is not correct. Check them and try again.",
  },
  unlock: {
    title: "Unlock",
    intro:
      "The service cannot be reached. Enter the Tabbymail password to work with the last synced state.",
    password: "Tabbymail password",
    submit: "Unlock",
    error: "The password is not correct. Check it and try again.",
  },
  paused: {
    title: "Enter the new password",
    noticeTitle: "This computer is paused",
    notice:
      "The password was reset without the recovery code. Until the new password is entered here, this computer sends and receives nothing.",
    intro:
      "With the new password this computer syncs again. If another device brought its state back first, this computer takes it over.",
    password: "New Tabbymail password",
    submit: "Continue",
    error:
      "This is not the new password. Use the password set during the reset.",
  },
  signOut: {
    button: "Sign out from this computer",
    title: "Sign out from this computer?",
    lost: "The mail, the search index, the keys and the mail passwords stored on this computer. What was synced stays with the service and returns after the next sign-in.",
    unsent: "2 changes were not sent yet and are lost.",
    lostPaused:
      "The mail, the search index, the keys, the mail passwords and the settings stored on this computer. The account at the service started empty after the reset, so they may exist nowhere else and are lost for good.",
    confirm: "Sign out",
  },
} as const;

export const de: Messages<typeof en> = {
  signIn: {
    title: "Anmelden",
    serviceAddress: "Adresse des Dienstes",
    serviceAddressHint: "Die Adresse vom Administrator.",
    userName: "Benutzername",
    password: "Tabbymail-Passwort",
    secondFactor: "Zweiter Faktor",
    secondFactorHint:
      "Nur wenn er eingeschaltet ist: der Code aus der Authenticator-App oder ein Wiederherstellungscode.",
    submit: "Anmelden",
    errorTitle: "Anmeldung fehlgeschlagen",
    error:
      "Benutzername, Passwort oder Code stimmen nicht. Bitte prüfen und erneut versuchen.",
  },
  unlock: {
    title: "Entsperren",
    intro:
      "Der Dienst ist nicht erreichbar. Mit dem Tabbymail-Passwort öffnet sich der zuletzt abgeglichene Stand.",
    password: "Tabbymail-Passwort",
    submit: "Entsperren",
    error: "Das Passwort stimmt nicht. Bitte prüfen und erneut versuchen.",
  },
  paused: {
    title: "Neues Passwort eingeben",
    noticeTitle: "Dieser Computer ist angehalten",
    notice:
      "Das Passwort wurde ohne Wiederherstellungscode zurückgesetzt. Bis hier das neue Passwort eingegeben ist, sendet und empfängt dieser Computer nichts.",
    intro:
      "Mit dem neuen Passwort gleicht dieser Computer wieder ab. Hat ein anderes Gerät seinen Stand schon zurückgebracht, übernimmt dieser Computer ihn.",
    password: "Neues Tabbymail-Passwort",
    submit: "Fortsetzen",
    error:
      "Das ist nicht das neue Passwort. Gefragt ist das beim Zurücksetzen vergebene Passwort.",
  },
  signOut: {
    button: "Von diesem Computer abmelden",
    title: "Von diesem Computer abmelden?",
    lost: "Die auf diesem Computer gespeicherten Mails, der Suchindex, die Schlüssel und die Mail-Passwörter. Was abgeglichen ist, bleibt beim Dienst und kommt nach der nächsten Anmeldung zurück.",
    unsent: "2 Änderungen wurden noch nicht gesendet und gehen verloren.",
    lostPaused:
      "Die auf diesem Computer gespeicherten Mails, der Suchindex, die Schlüssel, die Mail-Passwörter und die Einstellungen. Das Konto beim Dienst ist nach dem Zurücksetzen leer, deshalb gibt es sie vielleicht nirgends sonst, und sie sind endgültig verloren.",
    confirm: "Abmelden",
  },
};
