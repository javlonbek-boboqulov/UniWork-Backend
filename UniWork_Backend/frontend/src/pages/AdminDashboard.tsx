
import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock3,
  XCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000/api/v1";

interface Company {
  id: number;
  full_name: string;
  email: string;
  role: string;
  company_status: "pending" | "approved" | "rejected" | null;
  created_at: string;
}

export default function AdminDashboard() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("uniwork_token");

      const response = await fetch(`${API_URL}/users/admin/companies`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(
          response.status === 403
            ? "Admin huquqi talab qilinadi."
            : "Kompaniyalarni yuklab bo'lmadi."
        );
      }

      const data: Company[] = await response.json();
      setCompanies(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Xatolik yuz berdi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  async function updateStatus(
    companyId: number,
    newStatus: "approved" | "rejected"
  ) {
    const action =
      newStatus === "approved" ? "tasdiqlash" : "rad etish";

    if (!window.confirm(`Kompaniyani ${action}ni xohlaysizmi?`)) {
      return;
    }

    setUpdatingId(companyId);
    setError("");

    try {
      const token = localStorage.getItem("uniwork_token");

      const response = await fetch(
        `${API_URL}/users/admin/companies/${companyId}/status?new_status=${newStatus}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Kompaniya holatini yangilab bo'lmadi."
        );
      }

      await loadCompanies();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Xatolik yuz berdi."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const pending = companies.filter(
    (company) => company.company_status === "pending"
  );

  const approved = companies.filter(
    (company) => company.company_status === "approved"
  );

  const rejected = companies.filter(
    (company) => company.company_status === "rejected"
  );

  return (
    <div className="overview-page">
      <div className="overview-heading">
        <div>
          <div className="eyebrow">ADMIN WORKSPACE</div>
          <h1>Administrator paneli</h1>
          <p>Kompaniyalarni tekshiring va platformani boshqaring.</p>
        </div>

        <button
          className="overview-view-button"
          onClick={loadCompanies}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Yangilash
        </button>
      </div>

      <div className="overview-stats">
        <article className="overview-stat">
          <span className="overview-stat-icon purple">
            <Building2 />
          </span>
          <small>Jami kompaniyalar</small>
          <strong>{loading ? "..." : companies.length}</strong>
          <span>Barcha kompaniyalar</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon blue">
            <Clock3 />
          </span>
          <small>Kutilmoqda</small>
          <strong>{loading ? "..." : pending.length}</strong>
          <span>Admin tekshiruvini kutmoqda</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon green">
            <CheckCircle2 />
          </span>
          <small>Tasdiqlangan</small>
          <strong>{loading ? "..." : approved.length}</strong>
          <span>Faol kompaniyalar</span>
        </article>

        <article className="overview-stat">
          <span className="overview-stat-icon purple">
            <XCircle />
          </span>
          <small>Rad etilgan</small>
          <strong>{loading ? "..." : rejected.length}</strong>
          <span>Rad etilgan akkauntlar</span>
        </article>
      </div>

      <section className="overview-panel">
        <div className="overview-panel-heading">
          <div>
            <h2>
              <ShieldCheck size={20} /> Kompaniyalarni tasdiqlash
            </h2>
            <p>Kompaniya akkauntlarini tekshiring va qaror qabul qiling.</p>
          </div>
        </div>

        {error && (
          <p className="overview-message error">{error}</p>
        )}

        {loading ? (
          <p className="overview-message">Yuklanmoqda...</p>
        ) : companies.length === 0 ? (
          <div className="overview-empty">
            <Building2 size={30} />
            <h3>Hozircha kompaniyalar yo'q</h3>
            <p>Ro'yxatdan o'tgan kompaniyalar shu yerda ko'rinadi.</p>
          </div>
        ) : (
          <div className="overview-task-list">
            {companies.map((company) => (
              <article className="overview-task" key={company.id}>
                <span className="overview-task-icon">
                  <Building2 size={20} />
                </span>

                <div className="overview-task-info">
                  <h3>{company.full_name}</h3>
                  <p>{company.email}</p>
                  <div className="overview-tags">
                    <span>ID: {company.id}</span>
                    <span>
                      {company.company_status || "Holat belgilanmagan"}
                    </span>
                  </div>
                </div>

                <div className="overview-budget">
                  <small>
                    {new Date(company.created_at).toLocaleDateString("uz-UZ")}
                  </small>
                </div>

                <div className="overview-company-actions">
                  {company.company_status !== "approved" && (
                    <button
                      className="overview-view-button"
                      disabled={updatingId === company.id}
                      onClick={() =>
                        updateStatus(company.id, "approved")
                      }
                    >
                      <CheckCircle2 size={15} />
                      Tasdiqlash
                    </button>
                  )}

                  {company.company_status !== "rejected" && (
                    <button
                      className="overview-view-button"
                      disabled={updatingId === company.id}
                      onClick={() =>
                        updateStatus(company.id, "rejected")
                      }
                    >
                      <XCircle size={15} />
                      Rad etish
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
