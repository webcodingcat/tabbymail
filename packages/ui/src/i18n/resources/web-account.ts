import type { Messages } from "../types.js";

// My account, My devices and Administration of the web interface (approved draft texts).
export const en = {
  nav: {
    label: "Account",
    myAccount: "My account",
    myDevices: "My devices",
    administration: "Administration",
    signOut: "Sign out",
  },
  busy: "Loading",
  account: {
    userName: "User name",
    contactAddress: "Contact address",
  },
  password: {
    title: "Password",
    current: "Current password",
    new: "New password",
    repeat: "Repeat new password",
    code: "Code from the authenticator app",
    save: "Change password",
    wrong: "The current password is wrong. Type it again.",
    wrongOrCode: "The current password or the code is wrong. Type both again.",
    note: "Your synced data stays readable. Other web sessions end.",
    changed: "The password is changed. Other web sessions have ended.",
  },
  contact: {
    title: "Contact address",
    current: "Current address",
    new: "New address",
    save: "Change address",
    pending:
      "A confirmation link went to {{address}}. It is valid for 24 hours; the address counts once it is confirmed.",
    invalidAddress: "Enter the new address in the form name@domain.",
    sameAddress: "This is already the current address. Enter a different one.",
    mailNotSent:
      "The confirmation mail could not be sent. The address stays as it is; try again later.",
  },
  factor: {
    title: "Second factor",
    on: "On",
    off: "Off",
    offText:
      "With a second factor, signing in also asks for a code from an authenticator app.",
    switchOn: "Switch on",
    qr: "QR code",
    scan: "Scan the QR code with the authenticator app, or type the key:",
    code: "Code from the authenticator app",
    confirm: "Confirm",
    wrongCode:
      "The code is not correct. Type the current code from the authenticator app.",
    done: "The second factor is on.",
    switchOff: "Switch off",
    offNeeds: "Switching off needs the password and a current code.",
  },
  recovery: {
    title: "Recovery code",
    text: "With the recovery code a new password keeps your synced data readable, and it replaces a lost second factor. A new code replaces the old one.",
    create: "Create new recovery code",
    created: "New recovery code. The old one no longer works.",
  },
  devices: {
    title: "My devices",
    list: "Signed-in devices",
    firstSignIn: "First sign-in {{date}}",
    lastContact: "Last contact {{date}}",
    remove: "Remove",
    confirmTitle: "Remove {{name}}?",
    lost: "The device gets no more keys or data and deletes its local mail and settings the next time it reaches the Tabbymail server. To use it again, sign in there anew.",
    empty: "No devices",
    emptyText: "Devices appear here after signing in with the app.",
    error: "The devices could not be loaded.",
    errorAction: "Try again",
  },
  kind: {
    desktop: "Desktop app",
  },
  admin: {
    title: "Administration",
    accounts: "Accounts",
    administrator: "Administrator",
    lastAdmin: "Last administrator: cannot be deactivated, deleted or demoted.",
    actions: "Actions for {{name}}",
    state: { active: "Active", deactivated: "Deactivated", invited: "Invited" },
    deactivate: "Deactivate",
    reactivate: "Reactivate",
    delete: "Delete",
    grant: "Make administrator",
    revoke: "Remove administrator right",
    deactivateTitle: "Deactivate {{name}}?",
    deactivateLost:
      "The account can no longer sign in, and its devices get neither keys nor data until it is reactivated.",
    deleteTitle: "Delete {{name}}?",
    deleteLost:
      "Everything the Tabbymail server stores for this account is removed for good: synced data, devices and keys. Its devices keep their local data until signed out there.",
    revokeTitle: "Remove the administrator right of {{name}}?",
    invite: "Invite",
    userName: "User name",
    address: "Contact address",
    send: "Send invitation",
    invited:
      "The invitation went to {{address}}. The link works once and for 7 days.",
    mailNotSent:
      "The invitation was created, but the mail could not be sent. Copy the link and pass it on yourself. It works once and for 7 days.",
    invalidUsername:
      "User names have 1 to 64 lower-case letters, digits, dots, dashes or underscores.",
    invalidAddress: "Enter the contact address in the form name@domain.",
    usernameTaken: "This user name is already taken. Choose another one.",
    link: "Invitation link",
    copy: "Copy link",
    copied: "Copied",
    error: "The accounts could not be loaded.",
    errorAction: "Try again",
  },
} as const;

export const de: Messages<typeof en> = {
  nav: {
    label: "Konto",
    myAccount: "Mein Konto",
    myDevices: "Meine Geräte",
    administration: "Verwaltung",
    signOut: "Abmelden",
  },
  busy: "Wird geladen",
  account: {
    userName: "Benutzername",
    contactAddress: "Kontaktadresse",
  },
  password: {
    title: "Passwort",
    current: "Aktuelles Passwort",
    new: "Neues Passwort",
    repeat: "Neues Passwort wiederholen",
    code: "Code aus der Authenticator-App",
    save: "Passwort ändern",
    wrong: "Das aktuelle Passwort ist falsch. Bitte erneut eingeben.",
    wrongOrCode:
      "Das aktuelle Passwort oder der Code ist falsch. Bitte beides erneut eingeben.",
    note: "Die synchronisierten Daten bleiben lesbar. Andere Web-Sitzungen enden.",
    changed: "Das Passwort ist geändert. Andere Web-Sitzungen sind beendet.",
  },
  contact: {
    title: "Kontaktadresse",
    current: "Aktuelle Adresse",
    new: "Neue Adresse",
    save: "Adresse ändern",
    pending:
      "Ein Bestätigungslink ging an {{address}}. Er gilt 24 Stunden; die Adresse zählt erst nach der Bestätigung.",
    invalidAddress: "Die neue Adresse in der Form name@domain eingeben.",
    sameAddress:
      "Das ist schon die aktuelle Adresse. Bitte eine andere eingeben.",
    mailNotSent:
      "Die Bestätigungsmail konnte nicht gesendet werden. Die Adresse bleibt, wie sie ist; bitte später erneut versuchen.",
  },
  factor: {
    title: "Zweiter Faktor",
    on: "An",
    off: "Aus",
    offText:
      "Mit einem zweiten Faktor fragt die Anmeldung zusätzlich nach einem Code aus einer Authenticator-App.",
    switchOn: "Einschalten",
    qr: "QR-Code",
    scan: "QR-Code mit der Authenticator-App scannen oder den Schlüssel eingeben:",
    code: "Code aus der Authenticator-App",
    confirm: "Bestätigen",
    wrongCode:
      "Der Code stimmt nicht. Bitte den aktuellen Code aus der Authenticator-App eingeben.",
    done: "Der zweite Faktor ist an.",
    switchOff: "Ausschalten",
    offNeeds:
      "Zum Ausschalten werden das Passwort und ein aktueller Code gebraucht.",
  },
  recovery: {
    title: "Wiederherstellungscode",
    text: "Mit dem Wiederherstellungscode bleiben die synchronisierten Daten nach einem neuen Passwort lesbar, und er ersetzt einen verlorenen zweiten Faktor. Ein neuer Code ersetzt den alten.",
    create: "Neuen Wiederherstellungscode erstellen",
    created: "Neuer Wiederherstellungscode. Der alte gilt nicht mehr.",
  },
  devices: {
    title: "Meine Geräte",
    list: "Angemeldete Geräte",
    firstSignIn: "Erste Anmeldung {{date}}",
    lastContact: "Letzter Kontakt {{date}}",
    remove: "Entfernen",
    confirmTitle: "{{name}} entfernen?",
    lost: "Das Gerät bekommt keine Schlüssel und Daten mehr und löscht seine lokalen Mails und Einstellungen, sobald es den Tabbymail Server das nächste Mal erreicht. Zur weiteren Nutzung ist dort eine neue Anmeldung nötig.",
    empty: "Keine Geräte",
    emptyText: "Geräte erscheinen hier nach der Anmeldung in der App.",
    error: "Die Geräte konnten nicht geladen werden.",
    errorAction: "Erneut versuchen",
  },
  kind: {
    desktop: "Desktop-App",
  },
  admin: {
    title: "Verwaltung",
    accounts: "Konten",
    administrator: "Administrator",
    lastAdmin:
      "Letzter Administrator: kann nicht deaktiviert, gelöscht oder herabgestuft werden.",
    actions: "Aktionen für {{name}}",
    state: {
      active: "Aktiv",
      deactivated: "Deaktiviert",
      invited: "Eingeladen",
    },
    deactivate: "Deaktivieren",
    reactivate: "Reaktivieren",
    delete: "Löschen",
    grant: "Zum Administrator machen",
    revoke: "Administratorrecht entziehen",
    deactivateTitle: "{{name}} deaktivieren?",
    deactivateLost:
      "Das Konto kann sich nicht mehr anmelden, und seine Geräte bekommen bis zur Reaktivierung weder Schlüssel noch Daten.",
    deleteTitle: "{{name}} löschen?",
    deleteLost:
      "Alles, was der Tabbymail Server für dieses Konto speichert, wird endgültig entfernt: synchronisierte Daten, Geräte und Schlüssel. Die Geräte behalten ihre lokalen Daten bis zur Abmeldung dort.",
    revokeTitle: "Administratorrecht von {{name}} entziehen?",
    invite: "Einladen",
    userName: "Benutzername",
    address: "Kontaktadresse",
    send: "Einladung senden",
    invited:
      "Die Einladung ging an {{address}}. Der Link funktioniert einmal und 7 Tage lang.",
    mailNotSent:
      "Die Einladung wurde angelegt, aber die Mail konnte nicht gesendet werden. Den Link kopieren und selbst weitergeben. Er funktioniert einmal und 7 Tage lang.",
    invalidUsername:
      "Benutzernamen haben 1 bis 64 Kleinbuchstaben, Ziffern, Punkte, Bindestriche oder Unterstriche.",
    invalidAddress: "Die Kontaktadresse in der Form name@domain eingeben.",
    usernameTaken:
      "Dieser Benutzername ist schon vergeben. Bitte einen anderen wählen.",
    link: "Einladungslink",
    copy: "Link kopieren",
    copied: "Kopiert",
    error: "Die Konten konnten nicht geladen werden.",
    errorAction: "Erneut versuchen",
  },
};
