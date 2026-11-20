
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BriefcaseBusiness,
  FileText,
  Wallet,
  Sparkles,
  ArrowUpRight,
  Clock3,
  CheckCircle2,
  Zap,
  Hourglass,
  XCircle,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000/api/v1";

type UserProfile = {
  id: number;
  full_name: string;
  email: string;
  role: string;
  bio: string | null;
  skills: string | null;
};

type Task = {
  id: number;
  title: string;
  description?: string;
  category?: string;
  budget_usd?: number;
  estimated_days?: number;
  skills_required?: string;
};

type Application = {
  id: number;
  task_id: number;
  status: "pending" | "accepted" | "rejected" | "withdrawn";
};

type MatchTask = {
  id: number;
  match_score: number;
};

export default function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [matchingCount, setMatchingCount] = useState(0);

  const [userLoading, setUserLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [matchingLoading, setMatchingLoading] = useState(true);

  const [userError, setUserError] = useState("");
  const [tasksError, setTasksError] = useState("");
  const [applicationsError, setApplicationsError] = useState("");
  const [matchingError, setMatchingError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("uniwork_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    const headers = {
      Authorization: `Bearer ${token}`,
    };

    async function loadCurrentUser() {
      try {
        const response = await fetch(`${API_URL}/users/me`, {
          headers,
        });

        if (!response.ok) {
          throw new Error("Profil ma'lumotlarini yuklab bo‘lmadi.");
        }

        const data: UserProfile = await response.json();

        setUser(data);

        // Yangi profil ma'lumotlarini localStorage bilan ham sinxronlash
        localStorage.setItem("uniwork_user", JSON.stringify(data));
      } catch (err) {
        setUserError(
          err instanceof Error
            ? err.message
            : "Foydalanuvchi ma'lumotlarini yuklashda xatolik."
        );
      } finally {
        setUserLoading(false);
      }
    }

    async function loadTasks() {
      try {
        const response = await fetch(`${API_URL}/tasks/`, {
          headers,
        });

        if (!response.ok) {
          throw new Error("Topshiriqlarni yuklab bo‘lmadi.");
        }

        const data = await response.json();

        setTasks(Array.isArray(data) ? data : data.items || []);
      } catch {
        setTasksError("Topshiriqlar yuklanmadi.");
      } finally {
        setTasksLoading(false);
      }
    }

    async function loadApplications() {
      try {
        const response = await fetch(`${API_URL}/applications/mine`, {
          headers,
        });

        if (!response.ok) {
          throw new Error("Arizalarni yuklab bo‘lmadi.");
        }

        const data = await response.json();

        setApplications(Array.isArray(data) ? data : []);
      } catch {
        setApplicationsError("Arizalar yuklanmadi.");
      } finally {
        setApplicationsLoading(false);
      }
    }

    async function loadMatching() {
      try {
        const response = await fetch(
          `${API_URL}/tasks/matching/me`,
          { headers }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            typeof data.detail === "string"
              ? data.detail
              : "Matching ma'lumotlari yuklanmadi."
          );
        }

        const results: MatchTask[] = Array.isArray(data) ? data : [];

        setMatchingCount(results.length);
      } catch (err) {
        setMatchingError(
          err instanceof Error
            ? err.message
            : "AI Matching ishlamadi."
        );
      } finally {
        setMatchingLoading(false);
      }
    }

    loadCurrentUser();
    loadTasks();
    loadApplications();
    loadMatching();
  }, [navigate]);

  const pendingCount = applications.filter(
    (app) => app.status === "pending"
  ).length;

  const acceptedCount = applications.filter(
    (app) => app.status === "accepted"
  ).length;

  const rejectedCount = applications.filter(
    (app) => app.status === "rejected"
  ).length;

  const displayName = user?.full_name || "Foydalanuvchi";

  return (
    <div className="overview-page">
      <div className="overview-heading">
        <div>
          <div className="eyebrow">SHAXSIY KABINET</div>

          <h1>
            {userLoading
              ? "Salom! ..."
              : `Salom, ${displayName}!`}{" "}
            👋
          </h1>

          <p>Yangi imkoniyatlarni kashf etish vaqti keldi.</p>

          {userError && (
            <p className="overview-message error">{userError}</p>
          )}
        </div>

        <span className="overview-date">
          UniWork · Talabalar platformasi
        </span>
      </div>

      <div className="overview-stats">
        <article className="overview-stat">
          <span className="overview-stat-icon purple">
            <BriefcaseBusiness />
          </span>
          <small>Topshiriqlar</small>
          <strong>{tasksLoading ? "..." : tasks.length}</strong>
          <span>Mavjud loyihalar</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon blue">
            <FileText />
          </span>
          <small>Mening arizalarim</small>
          <strong>
            {applicationsLoading ? "..." : applications.length}
          </strong>
          <span>Jami yuborilgan arizalar</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon green">
            <CheckCircle2 />
          </span>
          <small>Qabul qilingan</small>
          <strong>
            {applicationsLoading ? "..." : acceptedCount}
          </strong>
          <span>Tanlangan loyihalar</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon pink">
            <Sparkles />
          </span>
          <small>AI Matching</small>
          <strong>
            {matchingLoading
              ? "..."
              : matchingError
                ? "—"
                : matchingCount}
          </strong>
          <span>Mos topshiriqlar</span>
        </article>
      </div>

      <section className="overview-panel">
        <div className="overview-panel-heading">
          <div>
            <h2>Arizalarim holati</h2>
            <p>Yuborgan arizalaringiz statistikasi</p>
          </div>

          <button
            onClick={() => navigate("/applications")}
            className="overview-text-button"
          >
            Arizalarni ko‘rish
            <ArrowUpRight size={16} />
          </button>
        </div>

        {applicationsLoading ? (
          <p className="overview-message">Arizalar yuklanmoqda...</p>
        ) : applicationsError ? (
          <p className="overview-message error">
            {applicationsError}
          </p>
        ) : (
          <div className="overview-features">
            <article>
              <Hourglass />
              <h3>{pendingCount}</h3>
              <p>Kutilayotgan arizalar</p>
            </article>

            <article>
              <CheckCircle2 />
              <h3>{acceptedCount}</h3>
              <p>Qabul qilingan arizalar</p>
            </article>

            <article>
              <XCircle />
              <h3>{rejectedCount}</h3>
              <p>Rad etilgan arizalar</p>
            </article>
          </div>
        )}
      </section>

      <section className="overview-panel">
        <div className="overview-panel-heading">
          <div>
            <h2>Siz uchun topshiriqlar</h2>
            <p>Platformadagi mavjud imkoniyatlar</p>
          </div>

          <button
            onClick={() => navigate("/tasks")}
            className="overview-text-button"
          >
            Barchasini ko‘rish
            <ArrowUpRight size={16} />
          </button>
        </div>

        {tasksLoading ? (
          <p className="overview-message">
            Topshiriqlar yuklanmoqda...
          </p>
        ) : tasksError ? (
          <p className="overview-message error">{tasksError}</p>
        ) : tasks.length === 0 ? (
          <div className="overview-empty">
            <BriefcaseBusiness size={30} />
            <h3>Hozircha topshiriqlar yo‘q</h3>
            <p>
              Yangi loyihalar joylashtirilganda shu yerda ko‘rinadi.
            </p>
          </div>
        ) : (
          <div className="overview-task-list">
            {tasks.slice(0, 5).map((task) => (
              <article className="overview-task" key={task.id}>
                <span className="overview-task-icon">
                  <Zap size={20} />
                </span>

                <div className="overview-task-info">
                  <h3>{task.title}</h3>
                  <p>
                    {task.description || task.category || "Yangi loyiha"}
                  </p>

                  <div className="overview-tags">
                    {(task.skills_required || "Yangi imkoniyat")
                      .split(",")
                      .slice(0, 3)
                      .map((skill) => (
                        <span key={skill}>{skill.trim()}</span>
                      ))}
                  </div>
                </div>

                <div className="overview-budget">
                  <strong>${task.budget_usd ?? 0}</strong>
                  <small>
                    <Clock3 size={13} />
                    {task.estimated_days ?? "—"} kun
                  </small>
                </div>

                <button
                  className="overview-view-button"
                  onClick={() => navigate(`/tasks/${task.id}`)}
                >
                  Ko‘rish
                  <ArrowUpRight size={14} />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="overview-panel">
        <div className="overview-panel-heading">
          <div>
            <h2>AI Matching imkoniyatlari</h2>
            <p>
              {matchingLoading
                ? "Mos topshiriqlar qidirilmoqda..."
                : matchingError
                  ? matchingError
                  : `${matchingCount} ta mos topshiriq topildi.`}
            </p>
          </div>

          <button
            onClick={() => navigate("/tasks")}
            className="overview-text-button"
          >
            AI Matching
            <Sparkles size={16} />
          </button>
        </div>

        <div className="overview-features">
          <article>
            <Sparkles />
            <h3>Shaxsiy tavsiyalar</h3>
            <p>Profilingizdagi ko‘nikmalarga mos loyihalar.</p>
          </article>

          <article>
            <CheckCircle2 />
            <h3>Haqiqiy tajriba</h3>
            <p>Amaliy loyihalarda qatnashib, portfolio yarating.</p>
          </article>

          <article>
            <Wallet />
            <h3>Daromad</h3>
            <p>
              Daromad hozircha to‘lov tasdiqlangandan keyin hisoblanadi.
            </p>
          </article>
        </div>
      </section>

      <section className="overview-panel">
        <div className="overview-panel-heading">
          <div>
            <h2>Daromad</h2>
            <p>
              To‘lov tizimi ulanmaguncha daromad hisoblanmaydi.
            </p>
          </div>
          <Wallet size={22} />
        </div>

        <div className="overview-income">
          <strong>$0</strong>
          <span>Hozircha tasdiqlangan to‘lov yo‘q</span>
        </div>
      </section>
    </div>
  );
}
