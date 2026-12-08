/** The time source of the service; tests pass a clock they advance. */
export interface Clock {
  /** Milliseconds since the epoch. */
  now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Sends the service's mails; rejects when the mail could not be handed over. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/**
 * An expected refusal of an account operation; the server answers it in
 * the error format with its status and code.
 */
export class AccountError extends Error {
  override name = "AccountError";
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
