import type { Messages } from "../../src/i18n/index.js";

export const en = {
  signIn: {
    title: "Sign in",
    serviceAddress: "Tabbymail server",
    userName: "User name",
    password: "Tabbymail password",
    submit: "Sign in",
    errorTitle: "Sign-in failed",
    error:
      "The user name or the password is not correct. Check them and try again.",
  },
  secondFactor: {
    intro: "Enter the code from the authenticator app.",
    code: "Code",
    error: "The code is not correct. Enter the current code and try again.",
    noAccess: "No access to the authenticator app?",
    noAccessHelp:
      "Sign in to the web interface of the Tabbymail server with the recovery code. There you connect a new authenticator app, then sign in here again.",
  },
  unlock: {
    title: "Unlock",
    intro:
      "The Tabbymail server cannot be reached. Enter the Tabbymail password to work with the last synced state.",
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
    lost: "The mail, the search index, the keys and the mail passwords stored on this computer. What was synced stays on the Tabbymail server and returns after the next sign-in.",
    unsent: "2 changes were not sent yet and are lost.",
    lostPaused:
      "The mail, the search index, the keys, the mail passwords and the settings stored on this computer. The account on the Tabbymail server started empty after the reset, so they may exist nowhere else and are lost for good.",
    confirm: "Sign out",
  },
} as const;

export const de: Messages<typeof en> = {
  signIn: {
    title: "Anmelden",
    serviceAddress: "Tabbymail Server",
    userName: "Benutzername",
    password: "Tabbymail-Passwort",
    submit: "Anmelden",
    errorTitle: "Anmeldung fehlgeschlagen",
    error:
      "Benutzername oder Passwort stimmen nicht. Bitte prüfen und erneut versuchen.",
  },
  secondFactor: {
    intro: "Code aus der Authenticator-App eingeben.",
    code: "Code",
    error:
      "Der Code stimmt nicht. Bitte den aktuellen Code eingeben und erneut versuchen.",
    noAccess: "Kein Zugriff auf die Authenticator-App?",
    noAccessHelp:
      "Mit dem Wiederherstellungscode in der Weboberfläche des Tabbymail Servers anmelden. Dort eine neue Authenticator-App verbinden und danach hier erneut anmelden.",
  },
  unlock: {
    title: "Entsperren",
    intro:
      "Der Tabbymail Server ist nicht erreichbar. Mit dem Tabbymail-Passwort öffnet sich der zuletzt abgeglichene Stand.",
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
    lost: "Die auf diesem Computer gespeicherten Mails, der Suchindex, die Schlüssel und die Mail-Passwörter. Was abgeglichen ist, bleibt auf dem Tabbymail Server und kommt nach der nächsten Anmeldung zurück.",
    unsent: "2 Änderungen wurden noch nicht gesendet und gehen verloren.",
    lostPaused:
      "Die auf diesem Computer gespeicherten Mails, der Suchindex, die Schlüssel, die Mail-Passwörter und die Einstellungen. Das Konto auf dem Tabbymail Server ist nach dem Zurücksetzen leer, deshalb gibt es sie vielleicht nirgends sonst, und sie sind endgültig verloren.",
    confirm: "Abmelden",
  },
};
