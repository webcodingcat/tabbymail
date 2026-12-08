import { useState, type ReactElement, type ReactNode } from "react";
import {
  Button as RacButton,
  Checkbox as RacCheckbox,
  FieldError,
  Group,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  ProgressBar,
  Select,
  SelectValue,
  Switch as RacSwitch,
  Text,
  TextField as RacTextField,
} from "react-aria-components";
import {
  LANGUAGE_NAMES,
  LANGUAGES,
  type Language,
  useI18n,
} from "../i18n/index.js";

/** Small spinner with an accessible name; used alone and inside busy buttons. */
export function BusyIndicator(props: { label: string }): ReactElement {
  return (
    <ProgressBar className="tm-busy" isIndeterminate aria-label={props.label}>
      <span className="tm-busy-spinner" aria-hidden="true" />
    </ProgressBar>
  );
}

function PendingIndicator(): ReactElement {
  const { t } = useI18n("blocks");
  return (
    <span className="tm-button-pending">
      <BusyIndicator label={t("busy")} />
    </span>
  );
}

export function Button(props: {
  variant?: "primary" | "secondary" | "destructive";
  type?: "button" | "submit";
  isPending?: boolean;
  isDisabled?: boolean;
  onPress?: () => void;
  children: ReactNode;
}): ReactElement {
  const { variant = "secondary", children, ...rest } = props;
  return (
    <RacButton {...rest} className="tm-button" data-variant={variant}>
      {props.isPending ? <PendingIndicator /> : null}
      <span className="tm-button-label">{children}</span>
    </RacButton>
  );
}

export function IconButton(props: {
  label: string;
  icon: ReactNode;
  isPending?: boolean;
  isDisabled?: boolean;
  onPress?: () => void;
}): ReactElement {
  const { label, icon, ...rest } = props;
  return (
    <RacButton
      {...rest}
      aria-label={label}
      className="tm-button"
      data-variant="icon"
    >
      {props.isPending ? <PendingIndicator /> : null}
      <span className="tm-button-label" aria-hidden="true">
        {icon}
      </span>
    </RacButton>
  );
}

interface TextFieldProps {
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  type?: "text" | "email" | "url";
  description?: string;
  errorMessage?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  autoFocus?: boolean;
}

function FieldTexts(props: {
  description: string | undefined;
  errorMessage: string | undefined;
}): ReactElement {
  return (
    <>
      {props.description !== undefined ? (
        <Text slot="description" className="tm-field-description">
          {props.description}
        </Text>
      ) : null}
      <FieldError className="tm-field-error">{props.errorMessage}</FieldError>
    </>
  );
}

export function TextField(props: TextFieldProps): ReactElement {
  const { label, description, errorMessage, ...field } = props;
  return (
    <RacTextField
      {...field}
      className="tm-field"
      isInvalid={errorMessage !== undefined}
    >
      <Label className="tm-field-label">{label}</Label>
      <Input className="tm-input" />
      <FieldTexts description={description} errorMessage={errorMessage} />
    </RacTextField>
  );
}

/** Text field for a password, with a button that shows or hides it. */
export function PasswordField(
  props: Omit<TextFieldProps, "type">,
): ReactElement {
  const { label, description, errorMessage, ...field } = props;
  const { t } = useI18n("blocks");
  const [visible, setVisible] = useState(false);
  return (
    <RacTextField
      {...field}
      type={visible ? "text" : "password"}
      className="tm-field"
      isInvalid={errorMessage !== undefined}
    >
      <Label className="tm-field-label">{label}</Label>
      <Group className="tm-input-group">
        <Input className="tm-input" />
        <RacButton
          className="tm-input-toggle"
          aria-label={
            visible ? t("passwordField.hide") : t("passwordField.show")
          }
          isDisabled={props.isDisabled ?? false}
          onPress={() => setVisible((v) => !v)}
        >
          <EyeIcon crossed={visible} />
        </RacButton>
      </Group>
      <FieldTexts description={description} errorMessage={errorMessage} />
    </RacTextField>
  );
}

function EyeIcon(props: { crossed: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {props.crossed ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

export function SelectField<K extends string>(props: {
  label: string;
  items: readonly { id: K; label: string }[];
  value: K;
  onChange: (id: K) => void;
  isDisabled?: boolean;
}): ReactElement {
  const { label, items, value, onChange, isDisabled = false } = props;
  return (
    <Select
      className="tm-field tm-select"
      value={value}
      onChange={(key) => {
        if (key !== null) onChange(key as K);
      }}
      isDisabled={isDisabled}
    >
      <Label className="tm-field-label">{label}</Label>
      <RacButton className="tm-select-trigger">
        <SelectValue className="tm-select-value" />
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </RacButton>
      <Popover className="tm-popover">
        <ListBox className="tm-listbox" items={items}>
          {(item) => (
            <ListBoxItem
              className="tm-listbox-item"
              id={item.id}
              textValue={item.label}
            >
              {item.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </Select>
  );
}

export function Checkbox(props: {
  children: ReactNode;
  isSelected?: boolean;
  onChange?: (selected: boolean) => void;
  isDisabled?: boolean;
}): ReactElement {
  const { children, ...rest } = props;
  return (
    <RacCheckbox {...rest} className="tm-checkbox">
      {({ isSelected }) => (
        <>
          <span className="tm-checkbox-box" aria-hidden="true">
            {isSelected ? (
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              >
                <path d="M5 12l5 5 9-10" />
              </svg>
            ) : null}
          </span>
          <span>{children}</span>
        </>
      )}
    </RacCheckbox>
  );
}

/**
 * A switch; with `offIcon` and `onIcon` the thumb shows the icon of the
 * current state. `hideLabel` hides the label visually; it stays the
 * accessible name.
 */
export function Switch(props: {
  children: ReactNode;
  isSelected?: boolean;
  onChange?: (selected: boolean) => void;
  isDisabled?: boolean;
  offIcon?: ReactNode;
  onIcon?: ReactNode;
  hideLabel?: boolean;
}): ReactElement {
  const { children, offIcon, onIcon, hideLabel = false, ...rest } = props;
  const withIcons = offIcon !== undefined && onIcon !== undefined;
  return (
    <RacSwitch
      {...rest}
      className="tm-switch"
      data-icons={withIcons ? "" : undefined}
    >
      {({ isSelected }) => (
        <>
          <span className="tm-switch-track" aria-hidden="true">
            <span className="tm-switch-thumb">
              {withIcons ? (isSelected ? onIcon : offIcon) : null}
            </span>
          </span>
          <span className={hideLabel ? "tm-visually-hidden" : undefined}>
            {children}
          </span>
        </>
      )}
    </RacSwitch>
  );
}

/** A sun, for the light side of a switch. */
export function SunIcon(): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 1.5v2.5M12 20v2.5M1.5 12h2.5M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
    </svg>
  );
}

/** A crescent moon, for the dark side of a switch. */
export function MoonIcon(): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M15.5 3a9 9 0 1 0 5.5 13.6A7.5 7.5 0 0 1 15.5 3z" />
    </svg>
  );
}

export function Badge(props: {
  children: ReactNode;
  tone?: "accent" | "neutral";
}): ReactElement {
  return (
    <span className="tm-badge" data-tone={props.tone ?? "accent"}>
      {props.children}
    </span>
  );
}

const LANGUAGE_ITEMS = LANGUAGES.map((id) => ({
  id,
  label: LANGUAGE_NAMES[id],
}));

/** Language choice; each language is named in its own language. */
export function LanguageSelect(): ReactElement {
  const { t, language, setLanguage } = useI18n("blocks");
  return (
    <SelectField<Language>
      label={t("languageSelect.label")}
      items={LANGUAGE_ITEMS}
      value={language}
      onChange={(id) => void setLanguage(id)}
    />
  );
}
