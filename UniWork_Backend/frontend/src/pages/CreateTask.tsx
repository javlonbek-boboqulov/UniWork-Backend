import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";

import CompanyStatusNotice from "../components/CompanyStatusNotice";
import PageBand from "../components/PageBand";
import TaskForm from "../components/TaskForm";
import { EMPTY_TASK_FORM, type TaskFormValues } from "../services/taskForm";
import { Button, ButtonLink } from "../components/ui";
import { api, errorMessage } from "../services/api";
import { POSTING_BLOCK_ID, companyPostingBlock } from "../services/companyStatus";
import { useCurrentUser } from "../services/currentUser";

export default function CreateTask() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  // Not approved yet (or rejected): the backend would refuse the task.
  const block = companyPostingBlock(user);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function create(values: TaskFormValues) {
    if (block) return;
    setError("");
    setSubmitting(true);
    try {
      await api.post("/tasks/", values);
      navigate("/company/dashboard", { replace: true });
    } catch (err) {
      // An unapproved company gets the backend's 403 message here.
      setError(errorMessage(err, "Topshiriq yaratishda xatolik yuz berdi."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageBand
        title="Yangi topshiriq"
        sub="Talabalar ko'radigan e'lon: aniq natija, byudjet va muddat."
        before={
          <Link to="/company/dashboard" className="back-link">
            <ArrowLeft size={18} aria-hidden="true" /> Topshiriqlarimga qaytish
          </Link>
        }
      />
      <div className="page-width page-body form-page">
        {block && <CompanyStatusNotice block={block} />}
        <TaskForm
          initial={EMPTY_TASK_FORM}
          submitting={submitting}
          error={error}
          onSubmit={create}
          actions={
            <>
              <ButtonLink to="/company/dashboard" variant="secondary">Bekor qilish</ButtonLink>
              <Button
                type="submit"
                variant="accent"
                disabled={submitting || block !== null}
                aria-describedby={block ? POSTING_BLOCK_ID : undefined}
              >
                <Send size={18} aria-hidden="true" />
                {submitting ? "E'lon qilinmoqda..." : "E'lon qilish"}
              </Button>
            </>
          }
        />
      </div>
    </>
  );
}
