import { CONFIG_VARIABLES } from "./config.js";

export interface CommandInfo {
  name: string;
  summary: string;
  options: readonly string[];
}

/** The commands of the program `tabbymail`; the source of its help. */
export const COMMANDS: readonly CommandInfo[] = [
  {
    name: "serve",
    summary:
      "Start the service: open the database in the data folder, apply migrations and serve the health request and the web interface.",
    options: ["--help"],
  },
];

/** The text `tabbymail --help` prints. */
export function programHelp(): string {
  const width = Math.max(...COMMANDS.map((command) => command.name.length));
  const lines = [
    "Usage: tabbymail <command> [options]",
    "",
    "Commands:",
    ...COMMANDS.map(
      (command) => `  ${command.name.padEnd(width)}  ${command.summary}`,
    ),
    "",
    "Options:",
    "  --help  Show this help",
    "",
    `Configuration is read from the environment: ${CONFIG_VARIABLES.join(", ")}.`,
  ];
  return lines.join("\n") + "\n";
}
