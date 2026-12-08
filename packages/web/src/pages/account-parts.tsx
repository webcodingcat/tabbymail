import { ServiceError } from "@tabbymail/core";
import type { useI18n } from "@tabbymail/ui/i18n";
import type { ReactElement, ReactNode } from "react";

// Pieces the sections of My account share.

export type T = ReturnType<typeof useI18n<"web">>["t"];

export const MIN_PASSWORD_LENGTH = 10;

/** One titled section of My account; `aside` follows the title (a badge). */
export function AccountSection(props: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <section className="web-account-section">
      <h2>
        {props.title}
        {props.aside}
      </h2>
      {props.children}
    </section>
  );
}

/** The error code of a service answer, "failed" for anything else. */
export function codeOf(error: unknown): string {
  return error instanceof ServiceError ? error.code : "failed";
}

/** A typed code without the spaces an authenticator app shows. */
export function cleanCode(code: string): string {
  return code.replace(/\s+/g, "");
}

/** The general message for a failure no field explains. */
export function failureText(t: T, error: unknown): string {
  switch (codeOf(error)) {
    case "network_error":
      return t("entry.unreachable");
    case "too_many_attempts":
      return t("entry.signIn.tooManyAttempts");
    default:
      return t("entry.failed");
  }
}
