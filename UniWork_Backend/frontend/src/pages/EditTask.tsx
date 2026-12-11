import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import PageBand from "../components/PageBand";
import TaskForm from "../components/TaskForm";
import { EMPTY_TASK_FORM, type TaskFormValues } from "../services/taskForm";
import { Button, ButtonLink, EmptyState, Loader } from "../components/ui";
import { api, errorMessage } from "../services/api";
import type { Task } from "../services/tasks";

export default function EditTask() {
  const navigate = useNavigate();
  const { taskId } = useParams();

  const [initial, setInitial] = useState<TaskFormValues | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<Task>(`/tasks/${taskId}`)
      .then((data) =>
        setInitial({
          title: data.title ?? "",
          description: data.description ?? "",
          category: data.category ?? EMPTY_TASK_FORM.category,
          skills_required: data.skills_required ?? "",
          budget_usd: data.budget_usd ?? EMPTY_TASK_FORM.budget_usd,
          estimated_days: data.estimated_days ?? EMPTY_TASK_FORM.estimated_days,
        })
      )
      .catch((err) => setLoadError(errorMessage(err, "Topshiriqni yuklab bo'lmadi.")));
  }, [taskId]);

  async function save(values: TaskFormValues) {
    setError("");
    setSaving(true);
    try {
      await api.patch(`/tasks/${taskId}`, values);
      navigate("/company/dashboard", { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Topshiriqni saqlashda xatolik yuz berdi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageBand
        title="Topshiriqni tahrirlash"
        sub={initial?.title}
        before={
          <Link to="/company/dashboard" className="back-link">
            <ArrowLeft size={18} aria-hidden="true" /> Topshiriqlarimga qaytish
          </Link>
        }
      />
      <div className="page-width page-body form-page">
        {loadError ? (
          <EmptyState
            tone="error"
            title="Topshiriq ochilmadi"
            action={<ButtonLink to="/company/dashboard" variant="secondary">Topshiriqlarimga qaytish</ButtonLink>}
          >
            {loadError}
          </EmptyState>
        ) : !initial ? (
          <Loader label="Topshiriq yuklanmoqda..." />
        ) : (
          <TaskForm
            initial={initial}
            submitting={saving}
            error={error}
            onSubmit={save}
            actions={
              <>
                <ButtonLink to="/company/dashboard" variant="secondary">Bekor qilish</ButtonLink>
                <Button type="submit" variant="primary" disabled={saving}>
                  <Save size={18} aria-hidden="true" />
                  {saving ? "Saqlanmoqda..." : "O'zgarishlarni saqlash"}
                </Button>
              </>
            }
          />
        )}
      </div>
    </>
  );
}
