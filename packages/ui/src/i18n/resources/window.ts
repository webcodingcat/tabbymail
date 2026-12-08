import type { Messages } from "../types.js";

export const en = {
  serviceAddress: "Tabbymail server",
  check: "Check",
  engine: "Engine {{version}}",
  service: "Tabbymail server: {{status}}, database: {{database}}",
  serviceError: "Tabbymail server: {{error}}",
  error: "Error: {{message}}",
} as const;

export const de: Messages<typeof en> = {
  serviceAddress: "Tabbymail Server",
  check: "Prüfen",
  engine: "Engine {{version}}",
  service: "Tabbymail Server: {{status}}, Datenbank: {{database}}",
  serviceError: "Tabbymail Server: {{error}}",
  error: "Fehler: {{message}}",
};
