import { type InputHTMLAttributes, type KeyboardEvent, useEffect, useRef, useState } from "react";

import {
  type ChoiceOption,
  commitMultiple,
  commitSingle,
  customValues,
  otherFieldProblem,
  toggleMultiple,
  toggleSingle,
} from "../../services/choices";
import Input from "./Input";

type BaseProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  options: readonly ChoiceOption[];
  /** Text of the last chip, which opens a field for any other value. null hides it. */
  otherLabel?: string | null;
  otherInputLabel?: string;
  otherInputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "value" | "onChange">;
  /** Checks typed text before it is accepted; a message keeps the field open. */
  validateOther?: (text: string) => string | null;
  /** How a typed value reads on its chip, e.g. "250" -> "$250". */
  formatCustom?: (value: string) => string;
  disabled?: boolean;
};

type SingleProps = BaseProps & {
  multiple?: false;
  value: string | null;
  onChange: (value: string | null) => void;
  /** The selected chip cannot be pressed off. */
  required?: boolean;
};

type MultipleProps = BaseProps & {
  multiple: true;
  value: readonly string[];
  onChange: (value: string[]) => void;
};

export type ChoiceChipsProps = SingleProps | MultipleProps;

/**
 * Pick instead of type: one or several chips (buttons with aria-pressed).
 * The last chip, "Boshqa…", opens a field underneath for a value that is
 * not on the list; Enter or leaving the field accepts it, the chip again
 * closes it, Escape closes it without a change.
 */
export default function ChoiceChips(props: ChoiceChipsProps) {
  const {
    id, label, hint, error, options, otherLabel = "Boshqa…", otherInputLabel = "O'z variantingiz",
    otherInputProps, validateOther, formatCustom = (value) => value, disabled,
  } = props;

  const selected: readonly string[] = props.multiple ? props.value : props.value ? [props.value] : [];
  const custom = customValues(options, selected);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [otherError, setOtherError] = useState("");
  const otherChip = useRef<HTMLButtonElement>(null);
  const otherInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) otherInput.current?.focus();
  }, [open]);

  // While the field is open and its text cannot be used, the field is
  // invalid for the browser too: a form submit stops and fires "invalid"
  // (handled below) instead of sending the previously selected chip.
  const problem = open ? otherFieldProblem(draft, validateOther, props.multiple) : null;
  useEffect(() => {
    otherInput.current?.setCustomValidity(problem ?? "");
  }, [problem, open]);

  function press(value: string) {
    if (!props.multiple) {
      // Pressing a listed option is the choice: the "Boshqa…" field closes.
      setOpen(false);
      setOtherError("");
    }
    if (props.multiple) props.onChange(toggleMultiple(props.value, value));
    else props.onChange(toggleSingle(props.value, value, props.required));
  }

  function toggleOther() {
    setOtherError("");
    if (open) {
      setOpen(false);
      return;
    }
    setDraft(!props.multiple && custom.length ? custom[0] : "");
    setOpen(true);
  }

  /** True when the text was accepted (or there was nothing to accept). */
  function commit(text: string): boolean {
    if (!text.trim()) {
      setOtherError("");
      return true;
    }
    const problem = validateOther?.(text.trim()) ?? null;
    if (problem) {
      setOtherError(problem);
      return false;
    }
    setOtherError("");
    if (props.multiple) {
      props.onChange(commitMultiple(options, props.value, text));
      setDraft("");
    } else {
      const value = commitSingle(options, text);
      if (value !== null) props.onChange(value);
    }
    return true;
  }

  function onOtherKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      // Inside a form, Enter would submit it: here it only accepts the value.
      event.preventDefault();
      if (commit(draft)) {
        setOpen(false);
        otherChip.current?.focus();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOtherError("");
      setOpen(false);
      otherChip.current?.focus();
    }
  }

  const labelId = `${id}-label`;
  const otherId = `${id}-other`;

  return (
    <div className={`field choice-field${error ? " field-invalid" : ""}`}>
      <span className="field-label" id={labelId}>{label}</span>
      <div
        className="chips"
        role="group"
        aria-labelledby={labelId}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="chip"
            aria-pressed={selected.includes(option.value)}
            onClick={() => press(option.value)}
            disabled={disabled}
          >
            {option.label}
          </button>
        ))}
        {custom.map((value) => (
          <button
            key={`custom-${value}`}
            type="button"
            className="chip"
            aria-pressed="true"
            onClick={() => press(value)}
            disabled={disabled}
          >
            {formatCustom(value)}
          </button>
        ))}
        {otherLabel !== null && (
          <button
            ref={otherChip}
            type="button"
            className="chip chip-other"
            aria-expanded={open}
            aria-controls={open ? otherId : undefined}
            onClick={toggleOther}
            disabled={disabled}
          >
            {otherLabel}
          </button>
        )}
      </div>
      {open && (
        <div className="choice-other">
          <Input
            ref={otherInput}
            id={otherId}
            label={otherInputLabel}
            hint={props.multiple ? "Enter bosing: variant qo'shiladi." : "Enter bosing yoki maydondan chiqing: qiymat saqlanadi."}
            error={otherError || undefined}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onOtherKeyDown}
            onBlur={() => commit(draft)}
            onInvalid={(event) => {
              // Our message under the field instead of the browser bubble.
              event.preventDefault();
              setOtherError(problem ?? "");
              // Focus the first invalid field only, not every one in turn.
              if (!document.activeElement?.matches("input:invalid, textarea:invalid")) event.currentTarget.focus();
            }}
            disabled={disabled}
            {...otherInputProps}
          />
        </div>
      )}
      {hint && !error && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}
