import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  FileText,
  Hourglass,
  RefreshCw,
  UserRound,
  XCircle,
} from "lucide-react";

import { api, errorMessage } from "../services/api";
import {
  type ApplicationStatus,
  applicationStatusInfo,
  taskStatusLabel,
} from "../services/statuses";

type Task = {
  id: number;
  title: string;
  status: string;
};

type Applicant = {
  id: number;
  full_name: string;
  skills: string | null;
  bio: string | null;
};

type TaskApplication = {
  id: number;
  task_id: number;
  cover_letter: string | null;
  status: ApplicationStatus;
  created_at: string;
  student: Applicant;
};

function splitSkills(skills: string | null): string[] {
  return (skills ?? "")
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
}

export default function TaskApplications() {
  const navigate = useNavigate();
  const { taskId } = useParams();

  const [task, setTask] = useState<Task | null>(null);
  const [applications, setApplications] = useState<TaskApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  // Sets state only after the requests answer (see load).
  const fetchAll = useCallback(
    () =>
      Promise.all([
        api.get<Task>(`/tasks/${taskId}`),
        api.get<TaskApplication[]>(`/applications/tasks/${taskId}`),
      ])
        .then(([taskData, applicationData]) => {
          setTask(taskData);
          setApplications(applicationData);
        })
        .catch((err) =>
          setError(errorMessage(err, "Arizalarni yuklab bo‘lmadi."))
        )
        .finally(() => setLoading(false)),
    [taskId]
  );

  function load() {
    setLoading(true);
    setError("");
    return fetchAll();
  }

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const pending = applications.filter((app) => app.status === "pending");
  const acceptedCount = applications.filter(
    (app) => app.status === "accepted"
  ).length;
  const rejectedCount = applications.filter(
    (app) => app.status === "rejected"
  ).length;

  async function changeStatus(
    application: TaskApplication,
    target: "accepted" | "rejected"
  ) {
    const name = application.student.full_name;

    if (target === "accepted") {
      const others = pending.length - 1;
      const message =
        `${name}ning arizasini qabul qilasizmi?\n\n` +
        "Topshiriq bajarilmoqda holatiga o‘tadi" +
        (others > 0
          ? ` va kutilayotgan qolgan ${others} ta ariza avtomatik rad etiladi.`
          : ".") +
        " Bu amalni ortga qaytarib bo‘lmaydi.";
      if (!window.confirm(message)) return;
    } else if (
      !window.confirm(
        `${name}ning arizasini rad etasizmi? Bu amalni ortga qaytarib bo‘lmaydi.`
      )
    ) {
      return;
    }

    setBusyId(application.id);
    setActionError("");

    try {
      await api.patch(`/applications/${application.id}/status`, {
        status: target,
      });
      // Accepting also rejects the other pending applications and moves the
      // task to in_progress, so reload both instead of patching one row.
      await load();
    } catch (err) {
      setActionError(errorMessage(err, "Ariza holatini o‘zgartirib bo‘lmadi."));
    } finally {
      setBusyId(null);
    }
  }

  const canAccept = task?.status === "open";

  return (
    <main className="applications-page">
      <button
        className="overview-view-button"
        onClick={() => navigate("/company/dashboard")}
      >
        <ArrowLeft size={16} /> Orqaga
      </button>

      <header className="applications-heading" style={{ marginTop: 24 }}>
        <div>
          <div className="eyebrow">TOPSHIRIQ ARIZALARI</div>
          <h1>{task?.title ?? "Arizalar"}</h1>
          <p>
            {task
              ? `Holati: ${taskStatusLabel(task.status)}. Talabalarning arizalarini ko‘rib chiqing.`
              : "Talabalarning arizalarini ko‘rib chiqing."}
          </p>
        </div>

        <button
          className="applications-refresh"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Yangilash
        </button>
      </header>

      <section className="applications-stats">
        <article>
          <FileText />
          <span>Jami arizalar</span>
          <strong>{applications.length}</strong>
        </article>
        <article>
          <Hourglass />
          <span>Kutilmoqda</span>
          <strong>{pending.length}</strong>
        </article>
        <article>
          <CheckCircle2 />
          <span>Qabul qilingan</span>
          <strong>{acceptedCount}</strong>
        </article>
        <article>
          <XCircle />
          <span>Rad etilgan</span>
          <strong>{rejectedCount}</strong>
        </article>
      </section>

      <section className="applications-content">
        <div className="applications-section-heading">
          <div>
            <h2>Kelgan arizalar</h2>
            <p>{applications.length} ta ariza topildi</p>
          </div>
        </div>

        {actionError && <p className="overview-message error">{actionError}</p>}

        {loading ? (
          <div className="applications-state">
            <span className="tasks-loader" />
            <p>Arizalar yuklanmoqda...</p>
          </div>
        ) : error ? (
          <div className="applications-state applications-error">
            <p>{error}</p>
            <button onClick={load}>Qayta urinish</button>
          </div>
        ) : applications.length === 0 ? (
          <div className="applications-empty">
            <span>
              <FileText size={30} />
            </span>
            <h3>Hozircha arizalar yo‘q</h3>
            <p>Talabalar ariza yuborganda ular shu yerda ko‘rinadi.</p>
          </div>
        ) : (
          <div className="applications-list">
            {applications.map((application) => {
              const status =
                applicationStatusInfo[application.status] ??
                applicationStatusInfo.pending;
              const StatusIcon = status.icon;
              const skills = splitSkills(application.student.skills);
              const busy = busyId === application.id;

              return (
                <article className="application-card" key={application.id}>
                  <div className="application-card-top">
                    <div className="application-project-icon">
                      <UserRound size={21} />
                    </div>

                    <span className={`application-status ${status.className}`}>
                      <StatusIcon size={14} />
                      {status.label}
                    </span>
                  </div>

                  <h3>{application.student.full_name}</h3>

                  {skills.length > 0 && (
                    <div className="overview-tags">
                      {skills.map((skill) => (
                        <span key={skill}>{skill}</span>
                      ))}
                    </div>
                  )}

                  {application.student.bio && (
                    <p className="applicant-bio">{application.student.bio}</p>
                  )}

                  <div className="application-meta" style={{ marginTop: 14 }}>
                    <span>
                      <CalendarDays size={15} />
                      {new Date(application.created_at).toLocaleDateString("uz-UZ")}
                    </span>
                  </div>

                  <div className="application-letter">
                    <strong>Cover letter</strong>
                    <p>
                      {application.cover_letter?.trim() ||
                        "Talaba xabar qoldirmagan."}
                    </p>
                  </div>

                  <div className="application-card-bottom">
                    <span>Ariza ID: #{application.id}</span>

                    {application.status === "pending" && (
                      <div className="application-actions">
                        <button
                          className="secondary"
                          onClick={() => changeStatus(application, "rejected")}
                          disabled={busy}
                        >
                          <XCircle size={15} /> Rad etish
                        </button>
                        {canAccept && (
                          <button
                            onClick={() => changeStatus(application, "accepted")}
                            disabled={busy}
                          >
                            <CheckCircle2 size={15} />
                            {busy ? "Saqlanmoqda..." : "Qabul qilish"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
