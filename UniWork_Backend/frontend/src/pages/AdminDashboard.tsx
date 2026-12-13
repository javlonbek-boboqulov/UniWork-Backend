import { useCallback, useEffect, useState } from "react";
import { Building2, RefreshCw } from "lucide-react";

import AdminCompanyReview from "../components/AdminCompanyReview";
import AdminPasswordReset from "../components/AdminPasswordReset";
import AdminRegistry from "../components/AdminRegistry";
import PageBand from "../components/PageBand";
import StatStrip from "../components/StatStrip";
import { Button, EmptyState, Loader } from "../components/ui";
import { ApiError, api, errorMessage } from "../services/api";
import { formatDate } from "../services/labels";

type CompanyStatus = "pending" | "approved" | "rejected";

interface Company {
  id: number;
  full_name: string;
  email: string;
  role: string;
  company_status: CompanyStatus | null;
  created_at: string;
  /** When the company sent its papers; null when it has not yet. */
  verification_submitted_at: string | null;
}

type Filter = "pending" | "approved" | "rejected" | "all";

const STATUS: Record<CompanyStatus, { label: string; tone: string }> = {
  pending: { label: "Kutilmoqda", tone: "amber" },
  approved: { label: "Tasdiqlangan", tone: "green" },
  rejected: { label: "Rad etilgan", tone: "red" },
};

const TABS: { value: Filter; label: string }[] = [
  { value: "pending", label: "Kutilmoqda" },
  { value: "approved", label: "Tasdiqlangan" },
  { value: "rejected", label: "Rad etilgan" },
  { value: "all", label: "Hammasi" },
];

export default function AdminDashboard() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(new Set());

  // Sets state only after the request answers (see reload).
  const fetchCompanies = useCallback(
    () =>
      api
        .get<Company[]>("/users/admin/companies")
        .then((data) => setCompanies(Array.isArray(data) ? data : []))
        .catch((err) =>
          setError(
            err instanceof ApiError && err.status === 403
              ? "Admin huquqi talab qilinadi."
              : errorMessage(err, "Kompaniyalarni yuklab bo'lmadi.")
          )
        )
        .finally(() => setLoading(false)),
    []
  );

  function reload() {
    setLoading(true);
    setError("");
    return fetchCompanies();
  }

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  function decided(company: Company, next: CompanyStatus) {
    setCompanies((previous) =>
      previous.map((item) => (item.id === company.id ? { ...item, company_status: next } : item))
    );
    setFresh((previous) => new Set(previous).add(company.id));
    setOpenId(null);
  }

  const count = (status: CompanyStatus) => companies.filter((company) => company.company_status === status).length;
  const visible = filter === "all" ? companies : companies.filter((company) => company.company_status === filter);
  const tabCount = (value: Filter) => (value === "all" ? companies.length : count(value));

  return (
    <>
      <PageBand
        title="Kompaniyalarni tasdiqlash"
        sub="Kompaniya yuborgan guvohnoma va STIR'ni rasmiy reyestrda tekshiring. Tasdiqlangan kompaniya topshiriq joylay oladi."
        actions={
          <Button variant="secondary" iconOnly onClick={reload} disabled={loading} aria-label="Ro'yxatni yangilash" title="Yangilash">
            <RefreshCw size={20} aria-hidden="true" />
          </Button>
        }
      >
        <div className="band-tabs" role="group" aria-label="Holat bo'yicha saralash">
          {TABS.map((tab) => (
            <button key={tab.value} type="button" aria-pressed={filter === tab.value} onClick={() => setFilter(tab.value)}>
              {tab.label}
              <span className="band-tab-count">{tabCount(tab.value)}</span>
            </button>
          ))}
        </div>
      </PageBand>

      <div className="page-width page-body cabinet-stack">
        {!loading && !error && (
          <StatStrip
            label="Kompaniyalar jamlanmasi"
            items={[
              { label: "Tekshiruv kutmoqda", value: count("pending"), tone: count("pending") ? "red" : "default" },
              { label: "Tasdiqlangan", value: count("approved"), tone: "green" },
              { label: "Rad etilgan", value: count("rejected"), tone: "muted" },
            ]}
          />
        )}

        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {loading ? (
          <Loader label="Kompaniyalar yuklanmoqda..." />
        ) : visible.length === 0 ? (
          <EmptyState icon={<Building2 size={24} />} title={filter === "pending" ? "Tekshiruv kutayotgan kompaniya yo'q" : "Bu holatda kompaniya yo'q"}>
            Yangi ro'yxatdan o'tgan kompaniyalar "Kutilmoqda" bo'limida chiqadi.
          </EmptyState>
        ) : (
          <ul className="row-list">
            {visible.map((company) => {
              const status = company.company_status ? STATUS[company.company_status] : null;
              const open = openId === company.id;
              return (
                <li key={company.id} className="sheet company-row">
                  <div className="company-row-main">
                    <h2>{company.full_name}</h2>
                    <p className="muted">{company.email} · ro'yxatdan o'tgan {formatDate(company.created_at)}</p>
                  </div>
                  <span
                    className={`stamp stamp-${status?.tone ?? "ink"} stamp-small${fresh.has(company.id) ? " stamp-animate" : ""}`}
                    role={fresh.has(company.id) ? "status" : undefined}
                  >
                    {status?.label ?? "Holat yo'q"}
                  </span>
                  <div className="company-row-actions">
                    {company.verification_submitted_at ? (
                      <Button variant={open ? "ghost" : "secondary"} size="sm" onClick={() => setOpenId(open ? null : company.id)} aria-expanded={open}>
                        {open ? "Yopish" : "Arizani ko'rish"}
                      </Button>
                    ) : (
                      <span className="muted">Ariza yuborilmagan</span>
                    )}
                  </div>
                  {open && (
                    <AdminCompanyReview
                      companyId={company.id}
                      companyName={company.full_name}
                      status={company.company_status}
                      onDecided={(decision) => decided(company, decision)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <AdminRegistry />

        <AdminPasswordReset />
      </div>
    </>
  );
}
