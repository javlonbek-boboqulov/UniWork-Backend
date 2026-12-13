import { type ReactNode, useState } from "react";

import { ChoiceChips, Input, SkillPicker, TextArea } from "./ui";
import { CATEGORY_OPTIONS, categoryLabel, formatPrice } from "../services/labels";
import { TASK_SKILLS_MAX_LENGTH, joinSkills, normalizeSkills, skillsForCategory } from "../services/skills";
import {
  BUDGET_OPTIONS,
  DAYS_OPTIONS,
  type TaskField,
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
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<TaskField, string>>>({});

  const skills = normalizeSkills(values.skills_required, { maxLength: TASK_SKILLS_MAX_LENGTH });

  function set<K extends keyof TaskFormValues>(field: K, value: TaskFormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  return (
    <form
      className="sheet task-form"
      // Uzbek messages under the fields instead of the browser's English bubbles.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const problems = taskFormProblems(values);
        // An open "Boshqa…" field reports its own problem through the invalid
        // event, which noValidate no longer fires on submit.
        form.checkValidity();
        const otherInvalid = [...form.querySelectorAll<HTMLInputElement>(".choice-field input:invalid")];
        // A budget typed into "Boshqa…" but wrong: its own message says more than "Byudjetni tanlang".
        if (otherInvalid.some((input) => input.id === "task-budget-other")) delete problems.budget;
        setFieldErrors(problems);
        const targets = [
          problems.title ? form.querySelector<HTMLElement>("#task-title") : null,
          problems.description ? form.querySelector<HTMLElement>("#task-description") : null,
          problems.budget ? form.querySelector<HTMLElement>('[aria-labelledby="task-budget-label"] button') : null,
          ...otherInvalid,
        ].filter((element): element is HTMLElement => element !== null);
        if (targets.length) {
          // First in the order the fields appear on the page.
          targets.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
          targets[0].focus();
          return;
        }
        onSubmit({ ...values, title: values.title.trim(), skills_required: values.skills_required.trim() });
      }}
    >
      <Input
        id="task-title"
        label="Topshiriq nomi"
        value={values.title}
        onChange={(event) => {
          set("title", event.target.value);
          setFieldErrors((errors) => ({ ...errors, title: undefined }));
        }}
        error={fieldErrors.title}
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
        onChange={(event) => {
          set("description", event.target.value);
          setFieldErrors((errors) => ({ ...errors, description: undefined }));
        }}
        error={fieldErrors.description}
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
        popular={skillsForCategory(values.category)}
        popularTitle={`Tavsiya: ${categoryLabel(values.category)}`}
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
          setFieldErrors((errors) => ({ ...errors, budget: undefined }));
        }}
        error={fieldErrors.budget}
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
