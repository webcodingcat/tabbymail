import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Button as RacButton,
  Dialog as RacDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { useI18n } from "../i18n/index.js";
import { Button } from "./controls.js";

function CloseIcon(): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/** Modal dialog with a title, a close button and optional actions at the bottom. */
export function Dialog(props: {
  title: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  actions?: ReactNode;
}): ReactElement {
  const { t } = useI18n("blocks");
  return (
    <ModalOverlay
      className="tm-overlay"
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      isDismissable
    >
      <Modal className="tm-modal">
        <RacDialog className="tm-dialog">
          <div className="tm-dialog-header">
            <Heading slot="title" className="tm-dialog-title">
              {props.title}
            </Heading>
            <RacButton
              slot="close"
              className="tm-button"
              data-variant="icon"
              aria-label={t("dialog.close")}
            >
              <CloseIcon />
            </RacButton>
          </div>
          <div className="tm-dialog-body">{props.children}</div>
          {props.actions !== undefined ? (
            <div className="tm-dialog-actions">{props.actions}</div>
          ) : null}
        </RacDialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * Asks before an action. A destructive confirmation is an alertdialog and
 * names what is lost; the confirm button is busy while `onConfirm` runs and
 * the dialog closes when it has finished.
 */
export function ConfirmDialog(props: {
  title: string;
  lost?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
}): ReactElement {
  const { t } = useI18n("blocks");
  const [pending, setPending] = useState(false);
  const destructive = props.destructive ?? false;

  async function confirm(): Promise<void> {
    setPending(true);
    try {
      await props.onConfirm();
      props.onOpenChange(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <ModalOverlay
      className="tm-overlay"
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      isDismissable={!pending}
      isKeyboardDismissDisabled={pending}
    >
      <Modal className="tm-modal">
        <RacDialog
          className="tm-dialog"
          role={destructive ? "alertdialog" : "dialog"}
        >
          <div className="tm-dialog-header">
            <Heading slot="title" className="tm-dialog-title">
              {props.title}
            </Heading>
          </div>
          {props.lost !== undefined ? (
            <div className="tm-dialog-body tm-dialog-lost">
              <p className="tm-dialog-lost-label">{t("dialog.lost")}</p>
              <div>{props.lost}</div>
            </div>
          ) : null}
          <div className="tm-dialog-actions">
            <Button
              isDisabled={pending}
              onPress={() => props.onOpenChange(false)}
            >
              {t("dialog.cancel")}
            </Button>
            <Button
              variant={destructive ? "destructive" : "primary"}
              isPending={pending}
              onPress={() => void confirm()}
            >
              {props.confirmLabel}
            </Button>
          </div>
        </RacDialog>
      </Modal>
    </ModalOverlay>
  );
}

const NOTICE_ICONS: Record<
  "info" | "warning" | "error" | "success",
  ReactElement
> = {
  info: <path d="M12 11v6M12 7.5v.5" />,
  warning: <path d="M12 8v5M12 16.5v.5" />,
  error: <path d="M9 9l6 6M15 9l-6 6" />,
  success: <path d="M7.5 12.5l3 3 6-6.5" />,
};

/** Information, warning, error or success; inline or as a banner across the top. */
export function Notice(props: {
  kind: "info" | "warning" | "error" | "success";
  banner?: boolean;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}): ReactElement {
  const urgent = props.kind === "error" || props.kind === "warning";
  return (
    <div
      className="tm-notice"
      data-kind={props.kind}
      data-banner={props.banner === true ? "" : undefined}
      role={urgent ? "alert" : "status"}
    >
      <svg
        className="tm-notice-icon"
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9.5" />
        {NOTICE_ICONS[props.kind]}
      </svg>
      <div className="tm-notice-content">
        {props.title !== undefined ? (
          <p className="tm-notice-title">{props.title}</p>
        ) : null}
        <div className="tm-notice-text">{props.children}</div>
      </div>
      {props.action !== undefined ? (
        <div className="tm-notice-action">{props.action}</div>
      ) : null}
    </div>
  );
}

/** Shown where a list or view has nothing to show yet. */
export function EmptyState(props: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}): ReactElement {
  return (
    <div className="tm-empty">
      <p className="tm-empty-title">{props.title}</p>
      {props.children !== undefined ? (
        <div className="tm-empty-text">{props.children}</div>
      ) : null}
      {props.action !== undefined ? (
        <div className="tm-empty-action">{props.action}</div>
      ) : null}
    </div>
  );
}

function groupsOfFour(code: string): string[] {
  const plain = code.replace(/[\s-]+/g, "");
  const groups: string[] = [];
  for (let i = 0; i < plain.length; i += 4) groups.push(plain.slice(i, i + 4));
  return groups;
}

const COPIED_MS = 2000;

/**
 * Recovery code in groups of four characters, with copy and print. Printing
 * marks this display so the print rules show only its heading and the code.
 * The display is a region named by its heading.
 */
export function RecoveryCodeDisplay(props: { code: string }): ReactElement {
  const { t } = useI18n("blocks");
  const ref = useRef<HTMLElement>(null);
  const headingId = useId();
  const [copied, setCopied] = useState(false);
  const groups = groupsOfFour(props.code);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(): Promise<void> {
    await navigator.clipboard.writeText(props.code);
    setCopied(true);
  }

  function print(): void {
    const root = document.documentElement;
    const element = ref.current;
    root.setAttribute("data-tm-print", "recovery-code");
    element?.setAttribute("data-printing", "");
    window.addEventListener(
      "afterprint",
      () => {
        root.removeAttribute("data-tm-print");
        element?.removeAttribute("data-printing");
      },
      { once: true },
    );
    window.print();
  }

  return (
    <section className="tm-recovery" ref={ref} aria-labelledby={headingId}>
      <p className="tm-recovery-heading" id={headingId}>
        {t("recoveryCode.heading")}
      </p>
      <p className="tm-recovery-code">
        {groups.map((group, index) => (
          <span key={index} className="tm-recovery-group">
            {group}
          </span>
        ))}
      </p>
      <div className="tm-recovery-actions">
        <Button onPress={() => void copy()}>
          {copied ? t("recoveryCode.copied") : t("recoveryCode.copy")}
        </Button>
        <Button onPress={print}>{t("recoveryCode.print")}</Button>
      </div>
    </section>
  );
}
