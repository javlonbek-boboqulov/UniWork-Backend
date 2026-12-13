import type { ChoiceOption } from "./choices";
import { formatPrice } from "./labels";

/** Values of the shared create/edit task form (components/TaskForm). */
export type TaskFormValues = {
  title: string;
  description: string;
  category: string;
  skills_required: string;
  /** null until the company picks one: money is never chosen for them. */
  budget_usd: number | null;
  estimated_days: number;
};

export const EMPTY_TASK_FORM: TaskFormValues = {
  title: "",
  description: "",
  category: "development",
  skills_required: "",
  budget_usd: null,
  estimated_days: 7,
};

/** Backend TaskCreate limits. */
export const BUDGET_MIN = 1;
export const BUDGET_MAX = 1_000_000;
export const DAYS_MIN = 1;
export const DAYS_MAX = 365;

export const BUDGET_OPTIONS: ChoiceOption[] = [50, 100, 200, 500].map((usd) => ({
  value: String(usd),
  label: formatPrice(usd),
}));

export const DAYS_OPTIONS: ChoiceOption[] = [3, 7, 14, 30].map((days) => ({
  value: String(days),
  label: `${days} kun`,
}));

function wholeNumberIn(text: string, min: number, max: number): boolean {
  const value = Number(text.trim().replace(/[\s$]/g, ""));
  return Number.isInteger(value) && value >= min && value <= max;
}

/** "Boshqa…" budget: whole dollars within the backend limit. */
export function validateBudget(text: string): string | null {
  return wholeNumberIn(text, BUDGET_MIN, BUDGET_MAX)
    ? null
    : `${formatPrice(BUDGET_MIN)} dan ${formatPrice(BUDGET_MAX)} gacha butun son kiriting.`;
}

export function validateTaskDays(text: string): string | null {
  return wholeNumberIn(text, DAYS_MIN, DAYS_MAX) ? null : `${DAYS_MIN} dan ${DAYS_MAX} gacha butun son kiriting.`;
}

/** "$1 200" or "1200" as typed -> 1200. Call after the validator accepted it. */
export function parseWhole(text: string): number {
  return Number(text.trim().replace(/[\s$]/g, ""));
}

export const BUDGET_REQUIRED_MESSAGE = "Byudjetni tanlang.";

/** Why the form cannot be sent yet, by field; empty when it can. */
export function taskFormProblems(values: TaskFormValues): { budget?: string } {
  return values.budget_usd === null ? { budget: BUDGET_REQUIRED_MESSAGE } : {};
}
