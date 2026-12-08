// Invented sample data of the Mailboxes, Signatures, Keys and Devices drafts.

export type Security = "tls" | "starttls" | "none";

export interface SampleMailbox {
  id: string;
  name: string;
  address: string;
  displayName: string;
  imap: { host: string; port: string; security: Security };
  smtp: { host: string; port: string; security: Security };
  username: string;
  syncPassword: boolean;
  signatureId: string | null;
  folders: number;
}

export const mailboxes: readonly SampleMailbox[] = [
  {
    id: "mb-work",
    name: "Work",
    address: "jana.berger@example.org",
    displayName: "Jana Berger",
    imap: { host: "imap.example.org", port: "993", security: "tls" },
    smtp: { host: "smtp.example.org", port: "587", security: "starttls" },
    username: "jana.berger",
    syncPassword: true,
    signatureId: "sig-work",
    folders: 14,
  },
  {
    id: "mb-home",
    name: "Home",
    address: "jana@example.net",
    displayName: "Jana",
    imap: { host: "mail.example.net", port: "993", security: "tls" },
    smtp: { host: "mail.example.net", port: "465", security: "tls" },
    username: "jana@example.net",
    syncPassword: false,
    signatureId: null,
    folders: 6,
  },
];

export interface SampleSignature {
  id: string;
  name: string;
  text: string;
}

export const signatures: readonly SampleSignature[] = [
  {
    id: "sig-work",
    name: "Work",
    text: "Jana Berger\nProject lead\nExample GmbH · Hauptstraße 1 · 10115 Berlin",
  },
  { id: "sig-short", name: "Short", text: "Jana" },
];

export interface SampleOwnKey {
  id: string;
  kind: "pgp" | "smime";
  addresses: readonly string[];
  fingerprint: string;
  expires: string | null;
}

export const ownKeys: readonly SampleOwnKey[] = [
  {
    id: "own-pgp",
    kind: "pgp",
    addresses: ["jana.berger@example.org", "jana@example.net"],
    fingerprint: "3A7F 21C9 8E04 B6D2 5F19  0C8A E4B7 9D21 6A3F 0E58",
    expires: null,
  },
  {
    id: "own-smime",
    kind: "smime",
    addresses: ["jana.berger@example.org"],
    fingerprint: "9C:41:E0:7B:2D:88:F3:16:A5:0E:6C:D9:47:B2:1F:83:5A:C0:E7:24",
    expires: "2027-09-30",
  },
];

export interface SamplePeerKey {
  id: string;
  kind: "pgp" | "smime";
  address: string;
  fingerprint: string;
  trust: "unknown" | "trusted" | "rejected";
  source: "mail" | "import";
}

export const peerKeys: readonly SamplePeerKey[] = [
  {
    id: "peer-tom",
    kind: "pgp",
    address: "tom.krause@example.com",
    fingerprint: "B812 77E0 4C3D 9A65 F0E1  2D4B 8C70 15A9 E3F6 4B20",
    trust: "trusted",
    source: "import",
  },
  {
    id: "peer-mira",
    kind: "pgp",
    address: "mira@example.net",
    fingerprint: "0F5C 9B31 A6E8 24D7 7C02  E91A 5B36 D4F8 1C9E 72A0",
    trust: "unknown",
    source: "mail",
  },
  {
    id: "peer-office",
    kind: "smime",
    address: "office@example.com",
    fingerprint: "2E:9A:41:C7:0D:5F:B3:68:E2:14:7A:C9:3F:80:D6:5B:E1:29:4C:A7",
    trust: "rejected",
    source: "mail",
  },
];

export interface SampleDevice {
  id: string;
  name: string;
  system: string;
  firstSignIn: string;
  lastContact: string;
  current: boolean;
}

export const devices: readonly SampleDevice[] = [
  {
    id: "dev-laptop",
    name: "ThinkPad",
    system: "Windows",
    firstSignIn: "2026-03-02T09:14:00",
    lastContact: "2026-12-08T10:42:00",
    current: true,
  },
  {
    id: "dev-mac",
    name: "MacBook Air",
    system: "macOS",
    firstSignIn: "2026-05-19T18:03:00",
    lastContact: "2026-12-07T21:15:00",
    current: false,
  },
  {
    id: "dev-office",
    name: "Office PC",
    system: "Linux",
    firstSignIn: "2026-01-11T08:30:00",
    lastContact: "2026-10-28T16:50:00",
    current: false,
  },
];
