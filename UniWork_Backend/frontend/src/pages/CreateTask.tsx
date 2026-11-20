
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, BriefcaseBusiness, Send } from "lucide-react";

const API_URL = "http://127.0.0.1:8000/api/v1";

export default function CreateTask() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "development",
    skills_required: "",
    budget_usd: 150,
    estimated_days: 10,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateField(
    field: keyof typeof form,
    value: string | number
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("uniwork_token");

      const response = await fetch(`${API_URL}/tasks/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Topshiriq yaratishda xatolik yuz berdi."
        );
      }

      navigate("/company/dashboard", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Server bilan bog'lanib bo'lmadi."
      );
    } finally {
      setLoading(false);
    }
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
          <h1>Yangi topshiriq</h1>
          <p>Talabalar uchun yangi loyiha va vazifani e'lon qiling.</p>
        </div>
      </div>

      <section className="overview-panel" style={{ maxWidth: 850 }}>
        <div className="overview-panel-heading">
          <div>
            <h2>
              <BriefcaseBusiness size={20} /> Topshiriq ma'lumotlari
            </h2>
            <p>Barcha kerakli ma'lumotlarni to'ldiring.</p>
          </div>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Topshiriq nomi</label>
          <input
            className="auth-input"
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            placeholder="Masalan: Python Backend Developer kerak"
            minLength={4}
            maxLength={180}
            required
          />

          <label>Batafsil tavsif</label>
          <textarea
            className="auth-input"
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Topshiriq haqida batafsil ma'lumot yozing..."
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

          {error && <p className="auth-error">{error}</p>}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            <Send size={17} />
            {loading ? "Yuborilmoqda..." : "Topshiriqni e'lon qilish"}
          </button>
        </form>
      </section>
    </div>
  );
}
