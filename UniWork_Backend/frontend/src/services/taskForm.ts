/** Values of the shared create/edit task form (components/TaskForm). */
export type TaskFormValues = {
  title: string;
  description: string;
  category: string;
  skills_required: string;
  budget_usd: number;
  estimated_days: number;
};

export const EMPTY_TASK_FORM: TaskFormValues = {
  title: "",
  description: "",
  category: "development",
  skills_required: "",
  budget_usd: 150,
  estimated_days: 10,
};
