import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, SearchX } from "lucide-react";

import ApplicationState from "../components/ApplicationState";
import QuickApply from "../components/QuickApply";
import { ButtonLink, EmptyState, Loader, Tag } from "../components/ui";
import { ApiError, api, errorMessage } from "../services/api";
import { revealAndFocus } from "../services/reveal";
import { useCurrentUser } from "../services/currentUser";
import { useDocumentTitle } from "../services/useDocumentTitle";
import {
  categoryLabel,
  daysLabel,
  formatDate,
  formatPrice,
  isShortDeadline,
  splitSkills,
  taskStatusLabel,
} from "../services/labels";
import { homePathFor } from "../services/roles";
import {
  type MyApplication,
  type Task,
  useMyApplications,
  withdrawConfirmText,
} from "../services/tasks";

export default function TaskDetails() {
  const { taskId } = useParams();
  const { user } = useCurrentUser();
  const isStudent = user.role === "student";
  const backPath = isStudent ? "/tasks" : homePathFor(user.role);

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [formError, setFormError] = useState("");
  const [fresh, setFresh] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const mine = useMyApplications(isStudent);
  const application = task ? mine.byTask.get(task.id) : undefined;
  useDocumentTitle(notFound ? "Topshiriq topilmadi" : task?.title);

  useEffect(() => {
    async function loadTask() {
      try {
        setTask(await api.get<Task>(`/tasks/${taskId}`));
      } catch (err) {
        // A missing task is an ordinary answer, not a failure: shown calmly below.
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
        else setError(errorMessage(err, "Topshiriqni yuklab bo'lmadi."));
      } finally {
        setLoading(false);
      }
    }

    loadTask();
  }, [taskId]);

  const applySection = useRef<HTMLElement>(null);
  const reveal = useRef(false);

  // The panel is replaced by the stamp: focus the section that holds it.
  useEffect(() => {
    if (!reveal.current || !application) return;
    reveal.current = false;
    revealAndFocus(applySection.current);
  }, [application]);

  function applied(created: MyApplication) {
    reveal.current = true;
    setFormError("");
    // The panel is replaced by the stamp: a second submit cannot happen.
    mine.remember(created);
    setFresh(true);
  }

  async function withdraw(current: MyApplication) {
    if (!window.confirm(withdrawConfirmText(task?.title ?? `Topshiriq #${current.task_id}`))) return;
    setWithdrawing(true);
    setFormError("");
    try {
      const updated = await api.post<MyApplication>(`/applications/${current.id}/withdraw`);
      mine.remember({ ...current, status: updated.status });
      setFresh(true);
    } catch (err) {
      setFormError(errorMessage(err, "Arizani qaytarib olib bo'lmadi."));
    } finally {
      setWithdrawing(false);
    }
  }

  if (loading) {
    return <div className="page-width page-body"><Loader /></div>;
  }

  if (notFound) {
    return (
      <div className="page-width page-body">
        <EmptyState
          icon={<SearchX size={24} />}
          title="Bu topshiriq topilmadi"
          action={
            <ButtonLink to={backPath} variant="primary">
              {isStudent ? "Barcha topshiriqlar" : "Topshiriqlarimga qaytish"}
            </ButtonLink>
          }
        >
          U o'chirilgan yoki havola noto'g'ri bo'lishi mumkin.
        </EmptyState>
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="page-width page-body">
        <EmptyState
          tone="error"
          title="Topshiriq ochilmadi"
          action={<ButtonLink to={backPath} variant="secondary">Orqaga qaytish</ButtonLink>}
        >
          {error || "Topshiriq topilmadi."}
        </EmptyState>
      </div>
    );
  }

  const skills = splitSkills(task.skills_required);
  const isOwner = user.role === "company" && task.company_id === user.id;
  const shortDeadline = isShortDeadline(task.estimated_days);

  return (
    <>
      <section className="page-band grid-paper">
        <div className="page-width">
          <Link to={backPath} className="back-link">
            <ArrowLeft size={18} aria-hidden="true" />
            {isStudent ? "Topshiriqlarga qaytish" : "Orqaga qaytish"}
          </Link>
          <span className="eyebrow-label task-detail-eyebrow">{categoryLabel(task.category)}</span>
          <h1 className="task-detail-title">{task.title}</h1>
          <p className="page-band-sub task-detail-company">
            {task.company_name || "Kompaniya"}
            {task.created_at && <span className="muted"> · {formatDate(task.created_at)}</span>}
          </p>
        </div>
      </section>

      <div className="page-width page-body task-detail">
        <div className="task-detail-main">
          <dl className="facts sheet">
            <div>
              <dt>Byudjet</dt>
              <dd className="task-price">{formatPrice(task.budget_usd)}</dd>
            </div>
            <div>
              <dt>Muddat</dt>
              <dd className={shortDeadline ? "facts-urgent" : undefined}>{daysLabel(task.estimated_days)}</dd>
            </div>
            <div>
              <dt>Holati</dt>
              <dd>{task.status ? taskStatusLabel(task.status) : "—"}</dd>
            </div>
          </dl>

          <section className="sheet task-detail-section" aria-labelledby="about-title">
            <h2 id="about-title">Topshiriq haqida</h2>
            <p className="task-detail-text">{task.description || "Qo'shimcha tavsif berilmagan."}</p>

            <h3>Kerakli ko'nikmalar</h3>
            {skills.length > 0 ? (
              <div className="tag-row">
                {skills.map((skill) => <Tag key={skill}>{skill}</Tag>)}
              </div>
            ) : (
              <p className="muted">Ko'nikmalar ko'rsatilmagan.</p>
            )}
          </section>
        </div>

        <aside className="task-detail-side" id="ariza">
          {isStudent && (
            <section className="sheet task-apply" ref={applySection} tabIndex={-1} aria-labelledby="apply-title">
              <h2 id="apply-title">Ariza</h2>

              {!mine.loaded ? (
                <Loader label="Ariza holati tekshirilmoqda..." />
              ) : application ? (
                <>
                  <p className="task-apply-lead">
                    {application.status === "pending"
                      ? "Arizangiz kompaniyaga yuborilgan. Javobni \"Arizalarim\" bo'limida kuzating."
                      : "Bu topshiriq bo'yicha arizangiz holati:"}
                  </p>
                  <ApplicationState
                    application={application}
                    fresh={fresh}
                    withdrawing={withdrawing}
                    onWithdraw={withdraw}
                    taskTitle={task.title}
                  />
                  {application.status === "withdrawn" && (
                    <p className="muted task-apply-note">
                      Qaytarib olingan arizani qayta yuborib bo'lmaydi.
                    </p>
                  )}
                </>
              ) : task.status === "open" ? (
                <QuickApply
                  task={task}
                  idPrefix="apply"
                  paymentNote
                  onApplied={applied}
                  onConflict={(message) => {
                    setFormError(message);
                    mine.reload();
                  }}
                />
              ) : (
                <p className="task-apply-lead">Bu topshiriq hozir arizalar qabul qilmaydi.</p>
              )}

              {mine.error && <p className="notice notice-error">{mine.error}</p>}
              {formError && <p className="notice notice-error" role="alert">{formError}</p>}
            </section>
          )}

          {isOwner && (
            <section className="sheet task-apply">
              <h2 id="apply-title">Arizalar</h2>
              <p className="task-apply-lead">Bu sizning topshirig'ingiz.</p>
              <ButtonLink to={`/company/tasks/${task.id}/applications`} variant="primary" block>
                Arizalarni ko'rish
              </ButtonLink>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
