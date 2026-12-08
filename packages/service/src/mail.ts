import nodemailer from "nodemailer";
import type { SmtpConfig } from "./config.js";
import type { Mailer } from "./types.js";

/** A failed hand-over to the SMTP server, carrying only Nodemailer's code. */
export class MailError extends Error {
  override name = "MailError";
  readonly code: string;

  constructor(code: string) {
    super(`The mail could not be sent (${code})`);
    this.code = code;
  }
}

/**
 * Sends through the configured SMTP server from `from`. Without a user it
 * sends without AUTH. A failure is rethrown as a `MailError` holding only
 * the error code, so neither the server's reply nor credentials travel on.
 */
export function createMailer(smtp: SmtpConfig, from: string): Mailer {
  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.security === "tls",
    requireTLS: smtp.security === "starttls",
    ignoreTLS: smtp.security === "none",
    ...(smtp.user
      ? { auth: { user: smtp.user, pass: smtp.password ?? "" } }
      : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return {
    async send(message) {
      try {
        await transport.sendMail({
          from,
          to: message.to,
          subject: message.subject,
          text: message.text,
          ...(message.html !== undefined ? { html: message.html } : {}),
        });
      } catch (error) {
        const code =
          typeof (error as { code?: unknown }).code === "string"
            ? (error as { code: string }).code
            : "EUNKNOWN";
        throw new MailError(code);
      }
    },
  };
}
