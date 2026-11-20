
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Clock3, Wallet, BriefcaseBusiness,
  Send, CheckCircle2
} from "lucide-react";

type Task = {
  id: number;
  title: string;
  description?: string;
  category?: string;
  budget_usd?: number;
  estimated_days?: number;
  skills_required?: string;
};

export default function TaskDetails() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    async function loadTask() {
      const token = localStorage.getItem("uniwork_token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await fetch(
          `http://127.0.0.1:8000/api/v1/tasks/${taskId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (!response.ok) throw new Error("Topshiriq topilmadi.");

        setTask(await response.json());
      } catch {
        setError("Topshiriqni yuklab bo‘lmadi.");
      } finally {
        setLoading(false);
      }
    }

    loadTask();
  }, [taskId, navigate]);

  async function applyToTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const token = localStorage.getItem("uniwork_token");
    if (!token) {
      navigate("/login");
      return;
    }

    setSending(true);

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/api/v1/applications/tasks/${taskId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ cover_letter: coverLetter }),
        }
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setMessage(data?.detail || "Ariza yuborilmadi.");
        return;
      }

      setMessage("Arizangiz muvaffaqiyatli yuborildi!");
      setCoverLetter("");
    } catch {
      setMessage("Server bilan bog‘lanib bo‘lmadi.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <div className="tasks-state"><span className="tasks-loader" /><p>Yuklanmoqda...</p></div>;
  }

  if (error || !task) {
    return (
      <div className="tasks-state tasks-error">
        <p>{error || "Topshiriq topilmadi."}</p>
        <button onClick={() => navigate("/tasks")}>Topshiriqlarga qaytish</button>
      </div>
    );
  }

  return (
    <main className="task-details-page">
      <Link to="/tasks" className="task-back-link">
        <ArrowLeft size={17} /> Topshiriqlarga qaytish
      </Link>

      <section className="task-details-card">
        <div className="task-details-top">
          <span className="task-card-icon"><BriefcaseBusiness size={24} /></span>
          <span className="task-category">{task.category || "Boshqa"}</span>
        </div>

        <div className="eyebrow">LOYIHA TAFSILOTLARI</div>
        <h1>{task.title}</h1>
        <p className="task-details-description">
          {task.description || "Ushbu topshiriq uchun qo‘shimcha tavsif berilmagan."}
        </p>

        <div className="task-details-stats">
          <article><Wallet /><small>Budjet</small><strong>${task.budget_usd ?? 0}</strong></article>
          <article><Clock3 /><small>Bajarish muddati</small><strong>{task.estimated_days ?? "—"} kun</strong></article>
          <article><CheckCircle2 /><small>Holati</small><strong>Ochiq</strong></article>
        </div>

        <h2>Kerakli ko‘nikmalar</h2>
        <div className="task-card-skills">
          {(task.skills_required || "Ko‘nikmalar ko‘rsatilmagan")
            .split(",").map((skill) => <span key={skill}>{skill.trim()}</span>)}
        </div>

        <form className="task-apply-form" onSubmit={applyToTask}>
          <h2>Ushbu topshiriqqa ariza yuborish</h2>
          <label htmlFor="cover-letter">Kompaniyaga xabaringiz</label>
          <textarea
            id="cover-letter"
            value={coverLetter}
            onChange={(event) => setCoverLetter(event.target.value)}
            placeholder="Nima uchun aynan siz ushbu topshiriqni bajara olishingizni yozing..."
            rows={5}
            required
          />
          {message && <p className="task-apply-message">{message}</p>}
          <button type="submit" disabled={sending}>
            <Send size={16} />
            {sending ? "Yuborilmoqda..." : "Ariza yuborish"}
          </button>
        </form>
      </section>
    </main>
  );
}

