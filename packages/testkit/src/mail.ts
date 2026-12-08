import { ImapFlow } from "imapflow";
import imapkit from "imapkit";
import { SMTPServer } from "smtp-server";
import { withDeadline } from "./deadline.js";

export interface MailServer {
  host: string;
  imapPort: number;
  smtpPort: number;
  canLogin(user: string, password: string): Promise<boolean>;
  stop(): Promise<void>;
}

const HOST = "127.0.0.1";
const STEP_DEADLINE_MS = 10_000;

// A local IMAP server (ImapKit) with one mailbox per user, and an SMTP
// server beside it that delivers each message into the INBOX of every
// recipient that is a user (ImapKit's own SMTP would deliver to the sender).
export async function startMailServer(
  users: Record<string, string>,
): Promise<MailServer> {
  const imap = imapkit({
    plugins: [
      "IDLE",
      "CONDSTORE",
      "MOVE",
      "UIDPLUS",
      "SPECIAL-USE",
      "AUTH-PLAIN",
    ],
    users: Object.fromEntries(
      Object.entries(users).map(([user, password]) => [user, { password }]),
    ),
  });
  const imapPort = await withDeadline(
    imap.start(0, HOST),
    STEP_DEADLINE_MS,
    "starting the IMAP server",
  );

  const smtp = new SMTPServer({
    authOptional: true,
    disabledCommands: ["STARTTLS", "AUTH"],
    logger: false,
    onRcptTo(address, _session, callback) {
      if (address.address in users) callback();
      else callback(new Error(`unknown recipient ${address.address}`));
    },
    onData(stream, session, callback) {
      const chunks: Buffer[] = [];
      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.once("error", callback);
      stream.once("end", () => {
        const raw = new Uint8Array(Buffer.concat(chunks));
        try {
          for (const recipient of session.envelope.rcptTo) {
            imap.control
              .account(recipient.address)
              .addMessage("INBOX", { raw });
          }
          callback();
        } catch (error) {
          callback(error instanceof Error ? error : new Error(String(error)));
        }
      });
    },
  });
  const smtpPort = await withDeadline(
    new Promise<number>((done, fail) => {
      smtp.once("error", fail);
      const server = smtp.listen(0, HOST, () => {
        const address = server.address();
        if (address === null || typeof address === "string") {
          fail(new Error("the SMTP server is not bound to a TCP port"));
        } else done(address.port);
      });
    }),
    STEP_DEADLINE_MS,
    "starting the SMTP server",
  );

  return {
    host: HOST,
    imapPort,
    smtpPort,
    async canLogin(user, password) {
      const client = new ImapFlow({
        host: HOST,
        port: imapPort,
        secure: false,
        auth: { user, pass: password },
        logger: false,
        connectionTimeout: STEP_DEADLINE_MS,
        greetingTimeout: STEP_DEADLINE_MS,
      });
      try {
        await withDeadline(client.connect(), STEP_DEADLINE_MS, "IMAP login");
      } catch (error) {
        client.close();
        // ImapFlow marks a rejected login on the error it throws.
        if (
          typeof error === "object" &&
          error !== null &&
          "authenticationFailed" in error &&
          error.authenticationFailed === true
        ) {
          return false;
        }
        throw error;
      }
      await withDeadline(client.logout(), STEP_DEADLINE_MS, "IMAP logout");
      return true;
    },
    async stop() {
      await withDeadline(
        Promise.all([
          imap.stop(),
          new Promise<void>((done) => {
            smtp.close(() => done());
          }),
        ]),
        STEP_DEADLINE_MS,
        "stopping the mail server",
      );
    },
  };
}
