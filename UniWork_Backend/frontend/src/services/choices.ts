/**
 * Pure state rules of ChoiceChips, kept apart so they can be tested without
 * a DOM. A value that is not one of the options is a "Boshqa" (other) value
 * the user typed.
 */
export type ChoiceOption = { value: string; label: string };

function sameText(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase("en-US") === b.trim().toLocaleLowerCase("en-US");
}

/** The option a typed text means, if it spells one ("bugun" -> today's option). */
export function matchingOption(options: readonly ChoiceOption[], text: string): ChoiceOption | undefined {
  return options.find((option) => sameText(option.value, text) || sameText(option.label, text));
}

export function isOptionValue(options: readonly ChoiceOption[], value: string): boolean {
  return options.some((option) => option.value === value);
}

/** Typed values among the selection, in order. */
export function customValues(options: readonly ChoiceOption[], values: readonly string[]): string[] {
  return values.filter((value) => value && !isOptionValue(options, value));
}

/** Single choice: pressing the selected chip again clears it, unless required. */
export function toggleSingle(current: string | null, value: string, required = false): string | null {
  if (current === value) return required ? current : null;
  return value;
}

export function toggleMultiple(current: readonly string[], value: string): string[] {
  return current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
}

/**
 * Accepts the text of the "Boshqa" field. Text that spells an option selects
 * that option; empty text changes nothing.
 */
export function commitSingle(options: readonly ChoiceOption[], text: string): string | null {
  const tidy = text.trim().replace(/\s+/g, " ");
  if (!tidy) return null;
  return matchingOption(options, tidy)?.value ?? tidy;
}

export function commitMultiple(options: readonly ChoiceOption[], current: readonly string[], text: string): string[] {
  const value = commitSingle(options, text);
  if (value === null || current.some((item) => sameText(item, value))) return [...current];
  return [...current, value];
}

export const OTHER_EMPTY_MESSAGE = "Qiymatni kiriting yoki maydonni yoping.";

/**
 * Why the open "Boshqa…" field cannot be submitted as it is, or null.
 * An empty field on a single choice is a problem: submitting would quietly
 * send the chip that was selected before. On a multiple choice an empty
 * field adds nothing, so it is fine.
 */
export function otherFieldProblem(
  text: string,
  validate?: (text: string) => string | null,
  multiple = false,
): string | null {
  const value = text.trim();
  if (!value) return multiple ? null : OTHER_EMPTY_MESSAGE;
  return validate?.(value) ?? null;
}
