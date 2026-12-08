import type { Messages } from "../types.js";

export const en = {
  title: "Tabbymail",
  serviceAddress: "Service address",
  check: "Check",
  engine: "Engine {{version}}",
  service: "Service: {{status}}, database: {{database}}",
  serviceError: "Service: {{error}}",
  error: "Error: {{message}}",
} as const;

export const de: Messages<typeof en> = {
  title: "Tabbymail",
  serviceAddress: "Adresse des Dienstes",
  check: "Prüfen",
  engine: "Engine {{version}}",
  service: "Dienst: {{status}}, Datenbank: {{database}}",
  serviceError: "Dienst: {{error}}",
  error: "Fehler: {{message}}",
};
