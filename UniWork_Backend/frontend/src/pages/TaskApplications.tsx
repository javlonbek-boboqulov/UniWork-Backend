import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, RefreshCw } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import ContactCard from "../components/ContactCard";
import PageBand from "../components/PageBand";
import { Button, EmptyState, Loader, Stamp, Tag } from "../components/ui";
import { api, errorMessage } from "../services/api";
import { countByStatus } from "../services/cabinet";
import { useDocumentTitle } from "../services/useDocumentTitle";
import { studyInfo } from "../services/profileOptions";
import { daysLabel, formatDate, formatPrice, splitSkills, taskStatusLabel } from "../services/labels";
import type { ApplicationStatus } from "../services/statuses";
import type { Task } from "../services/tasks";

type Applicant = {
  id: number;
  full_name: string;
  skills: string | null;
  bio: string | null;
  university?: string | null;
  study_year?: number | null;
};

type TaskApplication = {
  id: number;
  task_id: number;
  cover_letter: string | null;
  status: ApplicationStatus;
  created_at: string;
  student: Applicant;
  /** The student's email, only for the accepted application. */
  contact_email?: string | null;
};

const STATUS_TONE: Record<string, string> = { open: "ink", in_progress: "amber", completed: "green", cancelled: "red" };

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";
}

function nextStepText(status: string | undefined, pending: number): string {
  if (status === "open") {
    return pending > 0
      ? "Nomzodlarni ko'rib chiqing va bittasini qabul qiling. Qabul qilinganda qolgan kutilayotgan arizalar avtomatik rad etiladi."
      : "Hozircha ko'rib chiqiladigan ariza yo'q. Talabalar ariza yuborishi bilan shu yerda chiqadi.";
  }
  if (status === "in_progress") {
    return "Ish qabul qilingan nomzodda. Uning emaili kartasida: tafsilot va to'lovni kelishing, natijani tekshirgach topshiriqni yakunlang.";
  }
  if (status === "completed") return "Topshiriq yakunlangan. Talabaning portfoliosida bajarilgan ish sifatida ko'rinadi.";
  return "Topshiriq bekor qilingan. Arizalar faqat ko'rish uchun qoldi.";
}

export default function TaskApplications() {
  const { taskId } = useParams();

  const [task, setTask] = useState<Task | null>(null);
  const [applications, setApplications] = useState<TaskApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [completing, setCompleting] = useState(false);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [taskFresh, setTaskFresh] = useState(false);
  useDocumentTitle(task ? `Arizalar: ${task.title}` : null);
  const previous = useRef<Map<number, ApplicationStatus>>(new Map());

  // Sets state only after the requests answer (see reload). Statuses that
  // changed since the last load get a freshly pressed stamp.
  const fetchAll = useCallback(
    () =>
      Promise.all([
        api.get<Task>(`/tasks/${taskId}`),
        api.get<TaskApplication[]>(`/applications/tasks/${taskId}`),
      ])
        .then(([taskData, applicationData]) => {
          const changed = new Set<number>();
          for (const item of applicationData) {
            const before = previous.current.get(item.id);
            if (before && before !== item.status) changed.add(item.id);
          }
          previous.current = new Map(applicationData.map((item) => [item.id, item.status]));
          setFresh(changed);
          setTask(taskData);
          setApplications(applicationData);
        })
        .catch((err) => setError(errorMessage(err, "Arizalarni yuklab bo'lmadi.")))
        .finally(() => setLoading(false)),
    [taskId]
  );

  function reload() {
    setLoading(true);
    setError("");
    return fetchAll();
  }

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const counts = countByStatus(applications);

  async function changeStatus(application: TaskApplication, target: "accepted" | "rejected") {
    const name = application.student.full_name;
    if (target === "accepted") {
      const others = counts.pending - 1;
      const message =
        `${name}ning arizasini qabul qilasizmi?\n\n` +
        "Topshiriq bajarilmoqda holatiga o'tadi" +
        (others > 0 ? ` va kutilayotgan qolgan ${others} ta ariza avtomatik rad etiladi.` : ".") +
        " Bu amalni ortga qaytarib bo'lmaydi.";
      if (!window.confirm(message)) return;
    } else if (!window.confirm(`${name}ning arizasini rad etasizmi? Bu amalni ortga qaytarib bo'lmaydi.`)) {
      return;
    }

    setBusyId(application.id);
    setActionError("");
    try {
      await api.patch(`/applications/${application.id}/status`, { status: target });
      // Accepting also rejects the other pending applications and moves the
      // task to in_progress, so reload both instead of patching one row.
      if (target === "accepted") setTaskFresh(true);
      await fetchAll();
    } catch (err) {
      setActionError(errorMessage(err, "Ariza holatini o'zgartirib bo'lmadi."));
    } finally {
      setBusyId(null);
    }
  }

  async function completeTask() {
    if (!task) return;
    if (!window.confirm(`"${task.title}" topshirig'ini yakunlangan deb belgilaysizmi? Bu amalni ortga qaytarib bo'lmaydi.`)) return;

    setCompleting(true);
    setActionError("");
    try {
      setTask(await api.post<Task>(`/tasks/${task.id}/complete`));
      setTaskFresh(true);
    } catch (err) {
      setActionError(errorMessage(err, "Topshiriqni yakunlab bo'lmadi."));
    } finally {
      setCompleting(false);
    }
  }

  const canAccept = task?.status === "open";
  const status = task?.status ?? "open";

  return (
    <>
      <PageBand
        title={task?.title ?? "Arizalar"}
        before={
          <Link to="/company/dashboard" className="back-link">
            <ArrowLeft size={18} aria-hidden="true" /> Topshiriqlarimga qaytish
          </Link>
        }
        actions={
          <>
            {task && (
              <span
                className={`stamp stamp-${STATUS_TONE[status] ?? "ink"}${taskFresh ? " stamp-animate" : ""}`}
                role={taskFresh ? "status" : undefined}
              >
                {taskStatusLabel(status)}
              </span>
            )}
            <Button variant="secondary" iconOnly onClick={reload} disabled={loading} aria-label="Arizalarni yangilash" title="Yangilash">
              <RefreshCw size={20} aria-hidden="true" />
            </Button>
          </>
        }
      >
        {task && (
          <dl className="band-facts">
            <div><dt>Byudjet</dt><dd className="task-price">{formatPrice(task.budget_usd)}</dd></div>
            <div><dt>Muddat</dt><dd>{daysLabel(task.estimated_days)}</dd></div>
            <div><dt>Arizalar</dt><dd>{counts.all} ta</dd></div>
            <div><dt>Kutilmoqda</dt><dd>{counts.pending} ta</dd></div>
          </dl>
        )}
      </PageBand>

      <div className="page-width page-body cabinet-grid">
        <section className="cabinet-main" aria-labelledby="candidates-title">
          <h2 id="candidates-title" className="section-title">Nomzodlar</h2>
          {actionError && <p className="notice notice-error" role="alert">{actionError}</p>}

          {loading && applications.length === 0 ? (
            <Loader label="Arizalar yuklanmoqda..." />
          ) : error ? (
            <EmptyState tone="error" title="Yuklab bo'lmadi" action={<Button onClick={reload}>Qayta urinish</Button>}>
              {error}
            </EmptyState>
          ) : applications.length === 0 ? (
            <EmptyState icon={<FileText size={24} />} title="Hozircha ariza yo'q">
              Talabalar ariza yuborganda ular shu yerda ko'rinadi.
            </EmptyState>
          ) : (
            <ul className="row-list">
              {applications.map((application) => {
                const skills = splitSkills(application.student.skills);
                const busy = busyId === application.id;
                const settled = application.status !== "pending";
                return (
                  <li
                    key={application.id}
                    className={`sheet candidate${application.status === "rejected" || application.status === "withdrawn" ? " candidate-dim" : ""}`}
                  >
                    {settled && (
                      <Stamp status={application.status} animate={fresh.has(application.id)} className="candidate-stamp" />
                    )}
                    <div className="candidate-head">
                      <span className="candidate-avatar" aria-hidden="true">{initials(application.student.full_name)}</span>
                      <div>
                        <h3>{application.student.full_name}</h3>
                        {studyInfo(application.student.university, application.student.study_year) && (
                          <p className="candidate-study">
                            {studyInfo(application.student.university, application.student.study_year)}
                          </p>
                        )}
                        <p className="muted">Ariza: {formatDate(application.created_at)}</p>
                      </div>
                    </div>

                    {application.student.bio && <p className="candidate-bio">{application.student.bio}</p>}

                    {skills.length > 0 && (
                      <div className="tag-row">
                        {skills.map((skill) => <Tag key={skill}>{skill}</Tag>)}
                      </div>
                    )}

                    <blockquote className="candidate-letter">
                      <span className="candidate-letter-label">Xat</span>
                      {application.cover_letter?.trim() || "Talaba xabar qoldirmagan."}
                    </blockquote>

                    {application.contact_email && (
                      <ContactCard email={application.contact_email} viewer="company" taskTitle={task?.title} />
                    )}

                    {application.status === "pending" && (
                      <div className="candidate-actions">
                        <Button variant="secondary" size="sm" onClick={() => changeStatus(application, "rejected")} disabled={busy}>
                          Rad etish
                        </Button>
                        {canAccept && (
                          <Button variant="accent" size="sm" onClick={() => changeStatus(application, "accepted")} disabled={busy}>
                            {busy ? "Saqlanmoqda..." : "Qabul qilish"}
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="cabinet-side">
          <section className="sheet side-card grid-paper" aria-labelledby="task-next-title">
            <h2 id="task-next-title">Keyingi qadam</h2>
            <p className="side-text">{nextStepText(task?.status, counts.pending)}</p>
            {task?.status === "in_progress" && (
              <Button variant="primary" block onClick={completeTask} disabled={completing}>
                {completing ? "Yakunlanmoqda..." : "Topshiriqni yakunlash"}
              </Button>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
