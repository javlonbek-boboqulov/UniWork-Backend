import { type ReactNode, useState } from "react";

import { Input, TextArea } from "./ui";
import { CATEGORY_OPTIONS } from "../services/labels";
import type { TaskFormValues } from "../services/taskForm";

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

  function set<K extends keyof TaskFormValues>(field: K, value: TaskFormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  return (
    <form
      className="sheet task-form"
      onSubmit={(event) => {
        event.preventDefault();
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

      <div className="field">
        <label className="field-label" htmlFor="task-category">Yo'nalish</label>
        <select
          id="task-category"
          className="input"
          value={values.category}
          onChange={(event) => set("category", event.target.value)}
        >
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <Input
        id="task-skills"
        label="Kerakli ko'nikmalar"
        hint="Vergul bilan ajrating. AI Matching shu ro'yxat bo'yicha talabalarga tavsiya qiladi."
        value={values.skills_required}
        onChange={(event) => set("skills_required", event.target.value)}
        placeholder="Python, FastAPI, pytest"
        maxLength={1000}
      />

      <div className="task-form-row">
        <Input
          id="task-budget"
          label="Byudjet, $"
          type="number"
          inputMode="numeric"
          value={values.budget_usd}
          onChange={(event) => set("budget_usd", Number(event.target.value))}
          min={1}
          max={1000000}
          required
        />
        <Input
          id="task-days"
          label="Muddat, kun"
          type="number"
          inputMode="numeric"
          value={values.estimated_days}
          onChange={(event) => set("estimated_days", Number(event.target.value))}
          min={1}
          max={365}
          required
        />
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="task-form-actions" aria-busy={submitting}>{actions}</div>
    </form>
  );
}
