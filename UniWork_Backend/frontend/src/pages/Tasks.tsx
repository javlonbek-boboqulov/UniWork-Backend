
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  BriefcaseBusiness,
  Clock3,
  ArrowUpRight,
  SlidersHorizontal,
  RefreshCw,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  AlertCircle,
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

type MatchTask = Task & {
  match_score: number;
  matched_skills: string[];
  missing_skills: string[];
  match_reason: string;
};

const API_URL = "http://127.0.0.1:8000/api/v1";

const categories = [
  { value: "all", label: "Barchasi" },
  { value: "development", label: "Dasturlash" },
  { value: "design", label: "Dizayn" },
  { value: "testing", label: "Testlash" },
  { value: "data", label: "Data & AI" },
  { value: "content", label: "Kontent" },
  { value: "other", label: "Boshqa" },
];

export default function Tasks() {
  const navigate = useNavigate();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [matches, setMatches] = useState<MatchTask[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [mode, setMode] = useState<"all" | "matching">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [matchingLoaded, setMatchingLoaded] = useState(false);

  const token = localStorage.getItem("uniwork_token");

  async function loadTasks() {
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/tasks/`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error("Topshiriqlarni yuklab bo‘lmadi.");
      }

      const data = await response.json();
      setTasks(Array.isArray(data) ? data : data.items || []);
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

  async function loadMatching() {
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/tasks/matching/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "AI Matching natijalarini yuklab bo‘lmadi."
        );
      }

      setMatches(Array.isArray(data) ? data : []);
      setMatchingLoaded(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI Matching bilan bog‘lanib bo‘lmadi."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    if (mode === "matching" && !matchingLoaded) {
      loadMatching();
    }
  }, [mode]);

  const filteredTasks = useMemo(() => {
    const source: Task[] = mode === "matching" ? matches : tasks;
    const term = search.trim().toLowerCase();

    return source.filter((task) => {
      const matchesSearch = !term || [
        task.title,
        task.description,
        task.category,
        task.skills_required,
      ].some((value) => value?.toLowerCase().includes(term));

      const matchesCategory =
        category === "all" || task.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [tasks, matches, search, category, mode]);

  const currentMatches = mode === "matching" ? matches : [];

  return (
    <main className="tasks-page">
      <div className="tasks-back-row">
        <button
          className="tasks-back-button"
          onClick={() => {
            if (window.history.state?.idx > 0) {
              navigate(-1);
            } else {
              navigate("/dashboard");
            }
          }}
        >
          <span className="tasks-back-icon">
            <ArrowLeft size={18} />
          </span>
          <span>
            <strong>Orqaga</strong>
            <small>Oldingi sahifaga qaytish</small>
          </span>
        </button>
      </div>

      <header className="tasks-heading">
        <div>
          <div className="eyebrow">YANGI IMKONIYATLAR</div>
          <h1>Topshiriqlar</h1>
          <p>Bilimingizni amaliy loyihalarda sinab ko‘ring va daromad toping.</p>
        </div>

        <button
          className="tasks-refresh"
          onClick={mode === "matching" ? loadMatching : loadTasks}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? "spin-icon" : ""} />
          Yangilash
        </button>
      </header>

      <div className="tasks-mode-switch">
        <button
          className={mode === "all" ? "active" : ""}
          onClick={() => setMode("all")}
        >
          <BriefcaseBusiness size={17} />
          Barcha topshiriqlar
        </button>

        <button
          className={mode === "matching" ? "active" : ""}
          onClick={() => setMode("matching")}
        >
          <Sparkles size={17} />
          AI Matching
        </button>
      </div>

      {mode === "matching" && (
        <div className="matching-intro">
          <Sparkles size={23} />
          <div>
            <h3>Sizga mos topshiriqlar</h3>
            <p>
              Profilingizdagi ko‘nikmalar asosida mos loyihalar saralanadi.
            </p>
          </div>
        </div>
      )}

      <section className="tasks-toolbar">
        <div className="tasks-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Loyiha, ko‘nikma yoki texnologiya qidiring..."
          />
        </div>

        <div className="tasks-filter-label">
          <SlidersHorizontal size={16} />
          Kategoriya
        </div>

        <div className="tasks-categories">
          {categories.map((item) => (
            <button
              key={item.value}
              className={category === item.value ? "selected" : ""}
              onClick={() => setCategory(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <div className="tasks-results-heading">
        <div>
          <h2>
            {mode === "matching" ? "Sizga mos loyihalar" : "Mavjud loyihalar"}
          </h2>
          <p>{filteredTasks.length} ta topshiriq topildi</p>
        </div>

        <span className="tasks-live">
          <i /> Jonli ma’lumot
        </span>
      </div>

      {loading ? (
        <div className="tasks-state">
          <span className="tasks-loader" />
          <p>
            {mode === "matching"
              ? "AI sizga mos loyihalarni qidirmoqda..."
              : "Topshiriqlar yuklanmoqda..."}
          </p>
        </div>
      ) : error ? (
        <div className="tasks-state tasks-error">
          <AlertCircle size={28} />
          <p>{error}</p>
          {mode === "matching" && error.toLowerCase().includes("skills") && (
            <button onClick={() => navigate("/profile")}>
              Profilga o‘tish
            </button>
          )}
          <button
            onClick={mode === "matching" ? loadMatching : loadTasks}
          >
            Qayta urinish
          </button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="tasks-state">
          <BriefcaseBusiness size={34} />
          <h3>Topshiriqlar topilmadi</h3>
          <p>
            {mode === "matching"
              ? "Hozircha ko‘nikmalaringizga mos ochiq topshiriq topilmadi."
              : "Qidiruv yoki kategoriya filtrini o‘zgartirib ko‘ring."}
          </p>
          <button
            onClick={() => {
              setSearch("");
              setCategory("all");
            }}
          >
            Filtrlarni tozalash
          </button>
        </div>
      ) : (
        <div className="tasks-grid">
          {filteredTasks.map((task, index) => {
            const match = currentMatches.find((item) => item.id === task.id);

            return (
              <article
                className="task-card"
                key={task.id}
                style={{ animationDelay: `${index * 65}ms` }}
              >
                <div className="task-card-top">
                  <span className="task-card-icon">
                    <BriefcaseBusiness size={21} />
                  </span>
                  <span className="task-category">
                    {task.category || "Boshqa"}
                  </span>
                </div>

                {match && (
                  <div className="match-score">
                    <Sparkles size={15} />
                    {match.match_score}% moslik
                  </div>
                )}

                <h3>{task.title}</h3>

                <p className="task-card-description">
                  {task.description || "Ushbu loyiha bo‘yicha yangi imkoniyat."}
                </p>

                {match && (
                  <div className="match-details">
                    <p>{match.match_reason}</p>

                    {match.matched_skills.length > 0 && (
                      <div className="match-skills">
                        <strong>
                          <CheckCircle2 size={14} /> Mos ko‘nikmalar
                        </strong>
                        <div>
                          {match.matched_skills.map((skill) => (
                            <span key={skill}>{skill}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {match.missing_skills.length > 0 && (
                      <div className="match-skills missing">
                        <strong>O‘rganish kerak</strong>
                        <div>
                          {match.missing_skills.map((skill) => (
                            <span key={skill}>{skill}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!match && (
                  <div className="task-card-skills">
                    {(task.skills_required || "Ko‘nikmalar ko‘rsatilmagan")
                      .split(",")
                      .slice(0, 4)
                      .map((skill) => (
                        <span key={skill}>{skill.trim()}</span>
                      ))}
                  </div>
                )}

                <div className="task-card-bottom">
                  <div>
                    <strong>${task.budget_usd ?? 0}</strong>
                    <small>
                      <Clock3 size={13} /> {task.estimated_days ?? "—"} kun
                    </small>
                  </div>

                  <button onClick={() => navigate(`/tasks/${task.id}`)}>
                    Batafsil <ArrowUpRight size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
