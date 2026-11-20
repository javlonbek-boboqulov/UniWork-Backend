
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save, BriefcaseBusiness } from "lucide-react";

const API_URL = "http://127.0.0.1:8000/api/v1";

interface TaskForm {
  title: string;
  description: string;
  category: string;
  skills_required: string;
  budget_usd: number;
  estimated_days: number;
}

const initialForm: TaskForm = {
  title: "",
  description: "",
  category: "development",
  skills_required: "",
  budget_usd: 150,
  estimated_days: 10,
};

export default function EditTask() {
  const navigate = useNavigate();
  const { taskId } = useParams();

  const [form, setForm] = useState<TaskForm>(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTask() {
      const token = localStorage.getItem("uniwork_token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await fetch(`${API_URL}/tasks/${taskId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.detail || "Topshiriq topilmadi.");
        }

        setForm({
          title: data.title ?? "",
          description: data.description ?? "",
          category: data.category ?? "development",
          skills_required: data.skills_required ?? "",
          budget_usd: data.budget_usd ?? 150,
          estimated_days: data.estimated_days ?? 10,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Ma'lumotlarni yuklab bo'lmadi."
        );
      } finally {
        setLoading(false);
      }
    }

    loadTask();
  }, [taskId, navigate]);

  function updateField(
    field: keyof TaskForm,
    value: string | number
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const token = localStorage.getItem("uniwork_token");

      const response = await fetch(`${API_URL}/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.detail || "Topshiriqni saqlashda xatolik yuz berdi."
        );
      }

      navigate("/company/dashboard", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Server bilan bog'lanib bo'lmadi."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="tasks-state">
        <span className="tasks-loader" />
        <p>Topshiriq yuklanmoqda...</p>
      </div>
    );
  }

  return (
    <div className="overview-page">
      <button
        className="overview-view-button"
        onClick={() => navigate("/company/dashboard")}
      >
        <ArrowLeft size={16} /> Orqaga
      </button>

      <div className="overview-heading" style={{ marginTop: 24 }}>
        <div>
          <div className="eyebrow">COMPANY WORKSPACE</div>
          <h1>Topshiriqni tahrirlash</h1>
          <p>Topshiriq ma'lumotlarini yangilang.</p>
        </div>
      </div>

      <section className="overview-panel" style={{ maxWidth: 850 }}>
        <div className="overview-panel-heading">
          <div>
            <h2>
              <BriefcaseBusiness size={20} /> Topshiriq ma'lumotlari
            </h2>
            <p>O'zgartirishlarni saqlash uchun formani to'ldiring.</p>
          </div>
        </div>

        {error && <p className="auth-error">{error}</p>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Topshiriq nomi</label>
          <input
            className="auth-input"
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            minLength={4}
            maxLength={180}
            required
          />

          <label>Batafsil tavsif</label>
          <textarea
            className="auth-input"
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            minLength={20}
            maxLength={10000}
            rows={6}
            required
          />

          <label>Kategoriya</label>
          <select
            className="auth-input"
            value={form.category}
            onChange={(e) => updateField("category", e.target.value)}
          >
            <option value="development">Dasturlash</option>
            <option value="design">Dizayn</option>
            <option value="testing">Testlash</option>
            <option value="data">Data Science</option>
            <option value="content">Kontent</option>
            <option value="other">Boshqa</option>
          </select>

          <label>Kerakli ko'nikmalar</label>
          <input
            className="auth-input"
            value={form.skills_required}
            onChange={(e) =>
              updateField("skills_required", e.target.value)
            }
            placeholder="Python, FastAPI, MySQL, Git"
            maxLength={1000}
          />

          <label>Budjet (USD)</label>
          <input
            className="auth-input"
            type="number"
            value={form.budget_usd}
            onChange={(e) =>
              updateField("budget_usd", Number(e.target.value))
            }
            min={1}
            max={1000000}
            required
          />

          <label>Bajarish muddati (kun)</label>
          <input
            className="auth-input"
            type="number"
            value={form.estimated_days}
            onChange={(e) =>
              updateField("estimated_days", Number(e.target.value))
            }
            min={1}
            max={365}
            required
          />

          <button
            className="auth-submit"
            type="submit"
            disabled={saving}
          >
            <Save size={17} />
            {saving ? "Saqlanmoqda..." : "O'zgarishlarni saqlash"}
          </button>
        </form>
      </section>
    </div>
  );
}
