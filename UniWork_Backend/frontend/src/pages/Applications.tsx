import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, RefreshCw } from "lucide-react";

import ContactCard from "../components/ContactCard";
import PageBand from "../components/PageBand";
import { Button, ButtonLink, EmptyState, Loader, Stamp } from "../components/ui";
import { api, errorMessage } from "../services/api";
import { countByStatus } from "../services/cabinet";
import { formatDate, formatPrice } from "../services/labels";
import type { ApplicationStatus } from "../services/statuses";
import { type StudentApplication, withdrawConfirmText } from "../services/tasks";

type Filter = "all" | ApplicationStatus;

const TABS: { value: Filter; label: string }[] = [
  { value: "all", label: "Hammasi" },
  { value: "pending", label: "Kutilmoqda" },
  { value: "accepted", label: "Qabul qilindi" },
  { value: "rejected", label: "Rad etildi" },
  { value: "withdrawn", label: "Qaytarib olingan" },
];

/** In this list a pending application reads "Kutilmoqda", not "Ariza yuborildi". */
const STAMP_LABEL: Partial<Record<ApplicationStatus, string>> = { pending: "Kutilmoqda" };

export default function Applications() {
  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(new Set());

  // State is set only after the request answers, so the mount effect does
  // not set state synchronously; reload (button) resets first.
  const fetchApplications = useCallback(
    () =>
      api
        .get<StudentApplication[]>("/applications/mine")
        .then((data) => setApplications(Array.isArray(data) ? data : []))
        .catch((err) => setError(errorMessage(err, "Arizalarni yuklab bo'lmadi.")))
        .finally(() => setLoading(false)),
    []
  );

  function reload() {
    setLoading(true);
    setError("");
    fetchApplications();
  }

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  async function withdraw(application: StudentApplication) {
    const title = application.task?.title || `Topshiriq #${application.task_id}`;
    if (!window.confirm(withdrawConfirmText(title))) return;

    setWithdrawingId(application.id);
    setActionError("");
    try {
      const updated = await api.post<StudentApplication>(`/applications/${application.id}/withdraw`);
      setApplications((previous) =>
        previous.map((item) => (item.id === updated.id ? { ...item, status: updated.status } : item))
      );
      setFresh((previous) => new Set(previous).add(application.id));
    } catch (err) {
      setActionError(errorMessage(err, "Arizani qaytarib olib bo'lmadi."));
    } finally {
      setWithdrawingId(null);
    }
  }

  const counts = countByStatus(applications);
  const visible = filter === "all" ? applications : applications.filter((item) => item.status === filter);

  return (
    <>
      <PageBand
        title="Arizalarim"
        sub="Har bir arizaning holati muhr bilan belgilangan."
        actions={
          <Button variant="secondary" iconOnly onClick={reload} disabled={loading} aria-label="Ro'yxatni yangilash" title="Yangilash">
            <RefreshCw size={20} aria-hidden="true" />
          </Button>
        }
      >
        <div className="band-tabs" role="group" aria-label="Holat bo'yicha saralash">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={filter === tab.value}
              onClick={() => setFilter(tab.value)}
            >
              {tab.label}
              <span className="band-tab-count">{counts[tab.value]}</span>
            </button>
          ))}
        </div>
      </PageBand>

      <div className="page-width page-body cabinet-stack">
        {actionError && <p className="notice notice-error" role="alert">{actionError}</p>}

        {loading ? (
          <Loader label="Arizalar yuklanmoqda..." />
        ) : error ? (
          <EmptyState tone="error" title="Yuklab bo'lmadi" action={<Button onClick={reload}>Qayta urinish</Button>}>
            {error}
          </EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<FileText size={24} />}
            title={filter === "all" ? "Hali ariza yubormagansiz" : "Bu holatda ariza yo'q"}
            action={<ButtonLink to="/tasks" variant="primary">Topshiriqlarga o'tish</ButtonLink>}
          >
            Topshiriqlar ro'yxatidan mosini tanlab, kompaniyaga qisqa xat yozing.
          </EmptyState>
        ) : (
          <ul className="row-list">
            {visible.map((application) => (
              <li key={application.id} className="sheet app-row">
                <div className="app-row-main">
                  <h2>
                    <Link to={`/tasks/${application.task_id}`}>
                      {application.task?.title || `Topshiriq #${application.task_id}`}
                    </Link>
                  </h2>
                  <p className="muted">
                    {[application.task?.company_name, `yuborildi ${formatDate(application.created_at)}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {application.contact_email && (
                    <ContactCard
                      email={application.contact_email}
                      viewer="student"
                      taskTitle={application.task?.title}
                    />
                  )}
                </div>
                <span className="task-price">{formatPrice(application.task?.budget_usd)}</span>
                <div className="app-row-stamp">
                  <Stamp
                    status={application.status}
                    animate={fresh.has(application.id)}
                    label={STAMP_LABEL[application.status]}
                  />
                </div>
                <div className="app-row-actions">
                  <ButtonLink to={`/tasks/${application.task_id}`} variant="secondary" size="sm">Batafsil</ButtonLink>
                  {application.status === "pending" && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => withdraw(application)}
                      disabled={withdrawingId === application.id}
                    >
                      {withdrawingId === application.id ? "Qaytarilmoqda..." : "Qaytarib olish"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="muted footnote">
          Qaytarib olingan arizani qayta yuborib bo'lmaydi. Qabul qilingan ish "Daromad" bo'limida ko'rinadi.
        </p>
      </div>
    </>
  );
}
