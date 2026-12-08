import { CONFIG_VARIABLES } from "./config.js";

export interface CommandInfo {
  name: string;
  /** The arguments after the name, as shown in the help. */
  usage: string;
  summary: string;
  options: readonly string[];
}

/** The commands of the program `tabbymail`; the source of its help. */
export const COMMANDS: readonly CommandInfo[] = [
  {
    name: "serve",
    usage: "",
    summary:
      "Start the service: open the database in the data folder, apply migrations and serve the API, the health request and the web interface.",
    options: ["--help"],
  },
  {
    name: "create-admin",
    usage: "<user> <address> [--language de|en]",
    summary:
      "Invite a user with the administrator right; prints the invitation link and mails it when mail is configured.",
    options: ["--language"],
  },
  {
    name: "invite",
    usage: "<user> <address> [--language de|en]",
    summary:
      "Invite a user; prints the invitation link and mails it when mail is configured.",
    options: ["--language"],
  },
  {
    name: "accounts",
    usage: "",
    summary:
      "List the accounts with user name, state, administrator right and contact address.",
    options: [],
  },
  {
    name: "deactivate",
    usage: "<user>",
    summary: "Deactivate an account and end its sessions.",
    options: [],
  },
  {
    name: "reactivate",
    usage: "<user>",
    summary: "Reactivate a deactivated account.",
    options: [],
  },
  {
    name: "grant-admin",
    usage: "<user>",
    summary: "Give an account the administrator right.",
    options: [],
  },
  {
    name: "revoke-admin",
    usage: "<user>",
    summary: "Remove the administrator right from an account.",
    options: [],
  },
  {
    name: "delete",
    usage: "<user> [--yes]",
    summary:
      "Delete an account with all its data; without --yes it only says what would be lost.",
    options: ["--yes"],
  },
];

/** The text `tabbymail --help` prints. */
export function programHelp(): string {
  const heads = COMMANDS.map((command) =>
    command.usage ? `${command.name} ${command.usage}` : command.name,
  );
  const width = Math.max(...heads.map((head) => head.length));
  const lines = [
    "Usage: tabbymail <command> [arguments] [options]",
    "",
    "Commands:",
    ...COMMANDS.map(
      (command, index) =>
        `  ${(heads[index] ?? "").padEnd(width)}  ${command.summary}`,
    ),
    "",
    "Options:",
    "  --help      Show this help",
    "  --language  Language of the invitation mail, de or en (default en)",
    "  --yes       Confirm the deletion",
    "",
    "Accounts are named by their user name.",
    `Configuration is read from the environment: ${CONFIG_VARIABLES.join(", ")}.`,
  ];
  return lines.join("\n") + "\n";
}
