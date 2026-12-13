import { type ReactNode, useState } from "react";

import { ChoiceChips, Input, SkillPicker, TextArea } from "./ui";
import { CATEGORY_OPTIONS, categoryLabel, formatPrice } from "../services/labels";
import { TASK_SKILLS_MAX_LENGTH, joinSkills, normalizeSkills, skillsForCategory } from "../services/skills";
import {
  BUDGET_OPTIONS,
  DAYS_OPTIONS,
  taskFormProblems,
  type TaskFormValues,
  parseWhole,
  validateBudget,
  validateTaskDays,
} from "../services/taskForm";

type TaskFormProps = {
  initial: TaskFormValues;
  submitting: boolean;
  error: string;
  /** The submit button(s); the form wraps them. */
  actions: ReactNode;
  onSubmit: (values: TaskFormValues) => void;
};

/**
 * Create and edit share one form. Limits match the backend's TaskCreate
 * (title 4–180, description 20–10000, skills ≤1000, budget 1–1 000 000,
 * days 1–365); the backend checks again.
 */
export default function TaskForm({ initial, submitting, error, actions, onSubmit }: TaskFormProps) {
  const [values, setValues] = useState<TaskFormValues>(initial);
  const [budgetError, setBudgetError] = useState("");

  const skills = normalizeSkills(values.skills_required, { maxLength: TASK_SKILLS_MAX_LENGTH });

  function set<K extends keyof TaskFormValues>(field: K, value: TaskFormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  return (
    <form
      className="sheet task-form"
      onSubmit={(event) => {
        event.preventDefault();
        const problems = taskFormProblems(values);
        if (problems.budget) {
          setBudgetError(problems.budget);
          event.currentTarget.querySelector<HTMLButtonElement>('[aria-labelledby="task-budget-label"] button')?.focus();
          return;
        }
        onSubmit({ ...values, title: values.title.trim(), skills_required: values.skills_required.trim() });
      }}
    >
      <Input
        id="task-title"
        label="Topshiriq nomi"
        value={values.title}
        onChange={(event) => set("title", event.target.value)}
        placeholder="Masalan: FastAPI uchun avtomatik testlar"
        minLength={4}
        maxLength={180}
        required
      />

      <TextArea
        id="task-description"
        label="Batafsil tavsif"
        hint="Natija nima bo'lishi, qanday topshirilishi va nimalar beriladi. Kamida 20 ta belgi."
        value={values.description}
        onChange={(event) => set("description", event.target.value)}
        minLength={20}
        maxLength={10000}
        rows={7}
        required
      />

      <ChoiceChips
        id="task-category"
        label="Yo'nalish"
        options={CATEGORY_OPTIONS}
        value={values.category}
        onChange={(value) => value && set("category", value)}
        otherLabel={null}
        required
      />

      <SkillPicker
        id="task-skills"
        label="Kerakli ko'nikmalar"
        hint="AI Matching shu ro'yxat bo'yicha talabalarga tavsiya qiladi."
        value={skills}
        onChange={(next) => set("skills_required", joinSkills(next))}
        sections={[{
          title: `Tavsiya: ${categoryLabel(values.category)}`,
          skills: skillsForCategory(values.category, 6),
        }]}
        maxLength={TASK_SKILLS_MAX_LENGTH}
      />

      <ChoiceChips
        id="task-budget"
        label="Byudjet"
        options={BUDGET_OPTIONS}
        value={values.budget_usd === null ? null : String(values.budget_usd)}
        onChange={(value) => {
          if (!value) return;
          set("budget_usd", parseWhole(value));
          setBudgetError("");
        }}
        error={budgetError || undefined}
        otherInputLabel="Byudjet, $"
        otherInputProps={{ inputMode: "numeric", maxLength: 9, placeholder: "Masalan: 250" }}
        validateOther={validateBudget}
        formatCustom={(value) => formatPrice(Number(value))}
        required
      />

      <ChoiceChips
        id="task-days"
        label="Muddat"
        options={DAYS_OPTIONS}
        value={String(values.estimated_days)}
        onChange={(value) => value && set("estimated_days", parseWhole(value))}
        otherInputLabel="Muddat, kun"
        otherInputProps={{ inputMode: "numeric", maxLength: 3, placeholder: "Masalan: 10" }}
        validateOther={validateTaskDays}
        formatCustom={(value) => `${value} kun`}
        required
      />

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="task-form-actions" aria-busy={submitting}>{actions}</div>
    </form>
  );
}
