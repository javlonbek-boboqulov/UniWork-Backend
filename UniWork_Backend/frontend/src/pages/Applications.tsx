
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Clock3,
  Wallet,
  CalendarDays,
  RefreshCw,
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCircle2,
  XCircle,
  Hourglass,
} from "lucide-react";

type Task = {
  id: number;
  title: string;
  category: string;
  budget_usd: number;
  estimated_days: number;
};

type Application = {
  id: number;
  task_id: number;
  student_id: number;
  cover_letter: string | null;
  status: "pending" | "accepted" | "rejected" | "withdrawn";
  created_at: string;
  task: Task;
};

const statusInfo = {
  pending: { label: "Kutilmoqda", className: "pending", icon: Hourglass },
  accepted: { label: "Qabul qilindi", className: "accepted", icon: CheckCircle2 },
  rejected: { label: "Rad etildi", className: "rejected", icon: XCircle },
  withdrawn: { label: "Bekor qilingan", className: "withdrawn", icon: XCircle },
};

export default function Applications() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadApplications() {
    const token = localStorage.getItem("uniwork_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/api/v1/applications/mine",
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!response.ok) {
        throw new Error("Arizalarni yuklab bo‘lmadi.");
      }

      const data = await response.json();
      setApplications(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Server bilan bog‘lanib bo‘lmadi."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApplications();
  }, []);

  const pendingCount = applications.filter(
    (app) => app.status === "pending"
  ).length;

  const acceptedCount = applications.filter(
    (app) => app.status === "accepted"
  ).length;

  const rejectedCount = applications.filter(
    (app) => app.status === "rejected"
  ).length;

  return (
    <main className="applications-page">
      <header className="applications-heading">
        <div>
          <div className="eyebrow">ARIZALAR NAZORATI</div>
          <h1>Mening arizalarim</h1>
          <p>Yuborgan arizalaringiz va ularning holatini kuzatib boring.</p>
        </div>

        <button
          className="applications-refresh"
          onClick={loadApplications}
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
          <strong>{pendingCount}</strong>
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
            <h2>Yuborilgan arizalar</h2>
            <p>{applications.length} ta ariza topildi</p>
          </div>
        </div>

        {loading ? (
          <div className="applications-state">
            <span className="tasks-loader" />
            <p>Arizalar yuklanmoqda...</p>
          </div>
        ) : error ? (
          <div className="applications-state applications-error">
            <p>{error}</p>
            <button onClick={loadApplications}>Qayta urinish</button>
          </div>
        ) : applications.length === 0 ? (
          <div className="applications-empty">
            <span><FileText size={30} /></span>
            <h3>Hozircha arizalar yo‘q</h3>
            <p>Topshiriqlar orasidan o‘zingizga mos loyihani tanlang.</p>
            <button onClick={() => navigate("/tasks")}>
              Topshiriqlarni ko‘rish <ArrowUpRight size={16} />
            </button>
          </div>
        ) : (
          <div className="applications-list">
            {applications.map((application) => {
              const status =
                statusInfo[application.status] || statusInfo.pending;
              const StatusIcon = status.icon;

              return (
                <article className="application-card" key={application.id}>
                  <div className="application-card-top">
                    <div className="application-project-icon">
                      <BriefcaseBusiness size={21} />
                    </div>

                    <span className={`application-status ${status.className}`}>
                      <StatusIcon size={14} />
                      {status.label}
                    </span>
                  </div>

                  <h3>{application.task?.title || `Topshiriq #${application.task_id}`}</h3>

                  <div className="application-meta">
                    <span><Wallet size={15} /> ${application.task?.budget_usd ?? 0}</span>
                    <span><Clock3 size={15} /> {application.task?.estimated_days ?? "—"} kun</span>
                    <span><CalendarDays size={15} /> {new Date(application.created_at).toLocaleDateString("uz-UZ")}</span>
                  </div>

                  {application.cover_letter && (
                    <div className="application-letter">
                      <strong>Yuborilgan xabar</strong>
                      <p>{application.cover_letter}</p>
                    </div>
                  )}

                  <div className="application-card-bottom">
                    <span>Ariza ID: #{application.id}</span>
                    <button onClick={() => navigate(`/tasks/${application.task_id}`)}>
                      Loyihani ko‘rish <ArrowUpRight size={15} />
                    </button>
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
