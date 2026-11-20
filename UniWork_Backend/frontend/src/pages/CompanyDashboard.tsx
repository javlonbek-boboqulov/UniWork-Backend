
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BriefcaseBusiness,
  Plus,
  FileText,
  Clock3,
  ArrowUpRight,
  Pencil,
  Trash2,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000/api/v1";

interface Task {
  id: number;
  title: string;
  description: string;
  category: string;
  skills_required?: string | null;
  budget_usd: number;
  estimated_days: number;
  status: string;
}

export default function CompanyDashboard() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function loadTasks() {
    setError("");

    try {
      const token = localStorage.getItem("uniwork_token");

      const response = await fetch(`${API_URL}/tasks/mine`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Kompaniya topshiriqlarini yuklab bo'lmadi.");
      }

      const data = await response.json();
      setTasks(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Xatolik yuz berdi."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  async function deleteTask(task: Task) {
    const confirmed = window.confirm(
      `"${task.title}" topshirig'ini o'chirishni xohlaysizmi? Bu amalni ortga qaytarib bo'lmaydi.`
    );

    if (!confirmed) return;

    setDeletingId(task.id);
    setError("");

    try {
      const token = localStorage.getItem("uniwork_token");

      const response = await fetch(`${API_URL}/tasks/${task.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(
          data?.detail || "Topshiriqni o'chirishda xatolik yuz berdi."
        );
      }

      setTasks((previous) =>
        previous.filter((item) => item.id !== task.id)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Server bilan bog'lanib bo'lmadi."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="overview-page">
      <div className="overview-heading">
        <div>
          <div className="eyebrow">COMPANY WORKSPACE</div>
          <h1>Kompaniya kabineti</h1>
          <p>Topshiriqlaringiz va talabalar arizalarini boshqaring.</p>
        </div>

        <button
          className="auth-submit"
          onClick={() => navigate("/company/tasks/new")}
        >
          <Plus size={18} /> Yangi topshiriq
        </button>
      </div>

      <div className="overview-stats">
        <article className="overview-stat">
          <span className="overview-stat-icon purple">
            <BriefcaseBusiness />
          </span>
          <small>Jami topshiriqlar</small>
          <strong>{loading ? "..." : tasks.length}</strong>
          <span>Kompaniyangiz e'lonlari</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon blue">
            <Clock3 />
          </span>
          <small>Ochiq topshiriqlar</small>
          <strong>
            {loading
              ? "..."
              : tasks.filter((task) => task.status === "open").length}
          </strong>
          <span>Arizalar qabul qilinmoqda</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon green">
            <FileText />
          </span>
          <small>Yakunlangan topshiriqlar</small>
          <strong>
            {loading
              ? "..."
              : tasks.filter((task) => task.status === "completed").length}
          </strong>
          <span>Yakunlangan loyihalar</span>
        </article>
      </div>

      <section className="overview-panel">
        <div className="overview-panel-heading">
          <div>
            <h2>Mening topshiriqlarim</h2>
            <p>Kompaniyangiz joylagan barcha topshiriqlar</p>
          </div>
        </div>

        {error && (
          <p className="overview-message error">{error}</p>
        )}

        {loading ? (
          <p className="overview-message">Yuklanmoqda...</p>
        ) : tasks.length === 0 ? (
          <div className="overview-empty">
            <BriefcaseBusiness size={30} />
            <h3>Hozircha topshiriqlar yo'q</h3>
            <p>Birinchi topshirig'ingizni joylashtiring.</p>
          </div>
        ) : (
          <div className="overview-task-list">
            {tasks.map((task) => (
              <article className="overview-task" key={task.id}>
                <span className="overview-task-icon">
                  <BriefcaseBusiness size={20} />
                </span>

                <div className="overview-task-info">
                  <h3>{task.title}</h3>
                  <p>{task.description}</p>

                  <div className="overview-tags">
                    <span>{task.category}</span>
                    <span>{task.status}</span>
                    {task.skills_required && (
                      <span>{task.skills_required}</span>
                    )}
                  </div>
                </div>

                <div className="overview-budget">
                  <strong>${task.budget_usd}</strong>
                  <small>
                    <Clock3 size={13} />
                    {task.estimated_days} kun
                  </small>
                </div>

                <div className="overview-task-actions">
                  <button
                    className="overview-view-button"
                    onClick={() => navigate(`/company/tasks/${task.id}/edit`)}
                    title="Tahrirlash"
                  >
                    <Pencil size={14} /> Tahrirlash
                  </button>

                  <button
                    className="overview-view-button"
                    onClick={() => navigate(`/tasks/${task.id}`)}
                  >
                    Ko'rish <ArrowUpRight size={14} />
                  </button>

                  <button
                    className="overview-view-button"
                    onClick={() => deleteTask(task)}
                    disabled={deletingId === task.id}
                    title="O'chirish"
                  >
                    <Trash2 size={14} />
                    {deletingId === task.id ? "O'chirilmoqda..." : "O'chirish"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
