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
