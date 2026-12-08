// Plain content of the sync entries per collection, as in ARCHITECTURE
// "Sync entry envelope". Readers keep fields they do not know.

/** The plain content of an entry; unknown fields are kept and written back. */
export interface ItemContent {
  schema: number;
  [field: string]: unknown;
}

export type Security = "tls" | "starttls" | "none";

export interface ServerAddress {
  host: string;
  port: number;
  security: Security;
}

export interface MailboxContent extends ItemContent {
  name: string;
  address: string;
  displayName: string;
  imap: ServerAddress;
  smtp: ServerAddress;
  credential: { kind: "password"; username: string; syncPassword: boolean };
  signatureId: string | null;
}

export interface MailPasswordContent extends ItemContent {
  password: string;
}

export interface SignatureContent extends ItemContent {
  name: string;
  html: string;
  text: string;
}

export interface SettingContent extends ItemContent {
  key: string;
  value: string;
}

export type OwnKeyContent = ItemContent & {
  kind: "pgp" | "smime";
  addresses: string[];
};

export type PeerKeyContent = ItemContent & {
  kind: "pgp" | "smime";
  addresses: string[];
  trust: "unknown" | "trusted" | "rejected";
  source: "mail" | "import";
};
