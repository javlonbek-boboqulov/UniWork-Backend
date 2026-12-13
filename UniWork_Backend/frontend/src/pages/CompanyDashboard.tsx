import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BriefcaseBusiness, Plus } from "lucide-react";

import CompanyStatusNotice from "../components/CompanyStatusNotice";
import PageBand from "../components/PageBand";
import RowMenu from "../components/RowMenu";
import StatStrip from "../components/StatStrip";
import { Button, ButtonLink, EmptyState, Loader } from "../components/ui";
import { api, errorMessage } from "../services/api";
import { companyTaskCounts, sortCompanyTasks } from "../services/cabinet";
import { POSTING_BLOCK_ID, companyPostingBlock } from "../services/companyStatus";
import { useCurrentUser } from "../services/currentUser";
import { categoryLabel, daysLabel, formatDate, formatPrice, taskStatusLabel } from "../services/labels";
import type { CompanyTask } from "../services/tasks";

const STATUS_TONE: Record<string, string> = {
  open: "ink",
  in_progress: "amber",
  completed: "green",
  cancelled: "red",
};

export default function CompanyDashboard() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const block = companyPostingBlock(user);
  const [tasks, setTasks] = useState<CompanyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(new Set());

  useEffect(() => {
    let cancelled = false;
    api
      .get<CompanyTask[]>("/tasks/mine")
      .then((data) => {
        if (!cancelled) setTasks(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Kompaniya topshiriqlarini yuklab bo'lmadi."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function deleteTask(task: CompanyTask) {
    if (!window.confirm(`"${task.title}" topshirig'ini o'chirishni xohlaysizmi? Bu amalni ortga qaytarib bo'lmaydi.`)) return;

    setBusyId(task.id);
    setError("");
    try {
      // 409 (task has an accepted application): the backend's message is shown.
      await api.delete(`/tasks/${task.id}`);
      setTasks((previous) => previous.filter((item) => item.id !== task.id));
    } catch (err) {
      setError(errorMessage(err, "Topshiriqni o'chirishda xatolik yuz berdi."));
    } finally {
      setBusyId(null);
    }
  }

  async function changeTaskStatus(task: CompanyTask, action: "complete" | "cancel") {
    const question =
      action === "complete"
        ? `"${task.title}" topshirig'ini yakunlangan deb belgilaysizmi? Bu amalni ortga qaytarib bo'lmaydi.`
        : `"${task.title}" topshirig'ini bekor qilasizmi? Kutilayotgan arizalar rad etiladi, qabul qilingan ariza o'zgarmaydi. Bu amalni ortga qaytarib bo'lmaydi.`;
    if (!window.confirm(question)) return;

    setBusyId(task.id);
    setError("");
    try {
      const updated = await api.post<CompanyTask>(`/tasks/${task.id}/${action}`);
      setTasks((previous) =>
        previous.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                ...updated,
                // The status endpoints answer without counts; cancelling rejects pending ones.
                applications_count: item.applications_count,
                pending_applications: action === "cancel" ? 0 : item.pending_applications,
              }
            : item
        )
      );
      setFresh((previous) => new Set(previous).add(task.id));
    } catch (err) {
      setError(
        errorMessage(err, action === "complete" ? "Topshiriqni yakunlab bo'lmadi." : "Topshiriqni bekor qilib bo'lmadi.")
      );
    } finally {
      setBusyId(null);
    }
  }

  const counts = companyTaskCounts(tasks);
  const sorted = sortCompanyTasks(tasks);

  return (
    <>
      <PageBand
        title="Topshiriqlarim"
        sub={counts.newApplications > 0 ? "Ko'rib chiqilmagan arizalar birinchi o'rinda." : "Topshiriqlaringiz va ularning holati."}
      />

      <div className="page-width page-body cabinet-stack">
        {block && <CompanyStatusNotice block={block} />}
        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {loading ? (
          <Loader label="Topshiriqlar yuklanmoqda..." />
        ) : tasks.length === 0 && !error ? (
          <EmptyState
            icon={<BriefcaseBusiness size={24} />}
            title="Hali topshiriq joylamagansiz"
            action={
              block ? (
                <Button variant="accent" disabled aria-describedby={POSTING_BLOCK_ID}>
                  <Plus size={18} aria-hidden="true" /> Yangi topshiriq
                </Button>
              ) : (
                <ButtonLink to="/company/tasks/new" variant="accent">
                  <Plus size={18} aria-hidden="true" /> Yangi topshiriq
                </ButtonLink>
              )
            }
          >
            Vazifa, byudjet va muddatni yozing: talabalar arizalari shu yerda ko'rinadi.
          </EmptyState>
        ) : (
          <>
            <StatStrip
              label="Topshiriqlar jamlanmasi"
              items={[
                { label: "Ko'rib chiqilmagan arizalar", value: counts.newApplications, tone: counts.newApplications ? "red" : "default" },
                { label: "Ochiq", value: counts.open },
                { label: "Bajarilmoqda", value: counts.inProgress, tone: "amber" },
                { label: "Yakunlangan", value: counts.completed, tone: "green" },
              ]}
            />

            <ul className="row-list">
              {sorted.map((task) => {
                const busy = busyId === task.id;
                const active = task.status === "open" || task.status === "in_progress";
                return (
                  <li key={task.id} className="sheet company-row">
                    <div className="company-row-main">
                      <h2><Link to={`/tasks/${task.id}`}>{task.title}</Link></h2>
                      <p className="muted">
                        {[categoryLabel(task.category), daysLabel(task.estimated_days), task.created_at && `joylandi ${formatDate(task.created_at)}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <span className="task-price">{formatPrice(task.budget_usd)}</span>
                    <span
                      className={`stamp stamp-${STATUS_TONE[task.status] ?? "ink"} stamp-small${fresh.has(task.id) ? " stamp-animate" : ""}`}
                      role={fresh.has(task.id) ? "status" : undefined}
                    >
                      {taskStatusLabel(task.status)}
                    </span>
                    <div className="company-row-actions">
                      {task.status === "in_progress" && (
                        <Button variant="primary" size="sm" onClick={() => changeTaskStatus(task, "complete")} disabled={busy}>
                          Yakunlash
                        </Button>
                      )}
                      <ButtonLink
                        to={`/company/tasks/${task.id}/applications`}
                        variant={task.status === "in_progress" ? "secondary" : "primary"}
                        size="sm"
                      >
                        Arizalar
                        <span className={`count-badge${task.pending_applications > 0 && task.status === "open" ? " count-badge-hot" : ""}`}>
                          {task.status === "open" && task.pending_applications > 0
                            ? `${task.pending_applications} yangi`
                            : task.applications_count}
                        </span>
                      </ButtonLink>
                      <RowMenu
                        label={`"${task.title}": boshqa amallar`}
                        items={[
                          { label: "Tahrirlash", onSelect: () => navigate(`/company/tasks/${task.id}/edit`) },
                          { label: "Topshiriqni ko'rish", onSelect: () => navigate(`/tasks/${task.id}`) },
                          ...(active
                            ? [{ label: "Bekor qilish", danger: true, separated: true, disabled: busy, onSelect: () => changeTaskStatus(task, "cancel") }]
                            : []),
                          { label: busy ? "Bajarilmoqda..." : "O'chirish", danger: true, separated: !active, disabled: busy, onSelect: () => deleteTask(task) },
                        ]}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="muted footnote">
              "O'chirish" qabul qilingan arizasi bor topshiriqda ishlamaydi: unda "Bekor qilish"ni ishlating.
            </p>
          </>
        )}
      </div>
    </>
  );
}
