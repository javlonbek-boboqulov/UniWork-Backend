import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Circle } from "lucide-react";

import PageBand from "../components/PageBand";
import StatStrip from "../components/StatStrip";
import { ButtonLink, EmptyState, Loader, Tag } from "../components/ui";
import { ApiError, api, errorMessage } from "../services/api";
import { DONE_WORK_LABEL, DONE_WORK_NOTE } from "../services/application";
import { countByStatus, dashboardMatches, ledgerRows, ledgerTotals, nextStep, profileChecklist } from "../services/cabinet";
import { useCurrentUser } from "../services/currentUser";
import { categoryLabel, daysLabel, formatPrice } from "../services/labels";
import type { MatchTask, StudentApplication } from "../services/tasks";

function greetingSub(pending: number, accepted: number): string {
  if (accepted > 0) return `${accepted} ta topshiriq ustida ishlayapsiz.`;
  if (pending > 0) return `${pending} ta arizangiz kompaniya javobini kutmoqda.`;
  return "Bugun qaysi topshiriqni olasiz?";
}

export default function Dashboard() {
  const { user } = useCurrentUser();

  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState("");

  const [matches, setMatches] = useState<MatchTask[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState("");

  useEffect(() => {
    api
      .get<StudentApplication[]>("/applications/mine")
      .then((data) => setApplications(Array.isArray(data) ? data : []))
      .catch((err) => setApplicationsError(errorMessage(err, "Arizalarni yuklab bo'lmadi.")))
      .finally(() => setApplicationsLoading(false));

    api
      // More than three: tasks already applied to are taken out below.
      .get<MatchTask[]>("/tasks/matching/me?limit=10")
      .then((data) => setMatches(Array.isArray(data) ? data : []))
      .catch((err) => {
        // 400 = no skills in the profile yet: the "next step" card covers it.
        if (!(err instanceof ApiError && err.status === 400)) {
          setMatchesError(errorMessage(err, "Mos topshiriqlarni yuklab bo'lmadi."));
        }
      })
      .finally(() => setMatchesLoading(false));
  }, []);

  const counts = countByStatus(applications);
  const forYou = dashboardMatches(matches, applications);
  const totals = ledgerTotals(ledgerRows(applications));
  const step = nextStep(user, counts);
  const checklist = profileChecklist(user);
  const doneChecks = checklist.filter((check) => check.done).length;
  const firstName = (user.full_name || "").trim().split(/\s+/)[0] || "talaba";

  return (
    <>
      <PageBand
        title={`Salom, ${firstName}`}
        sub={applicationsLoading ? "Yuklanmoqda..." : greetingSub(counts.pending, totals.activeCount)}
        actions={<ButtonLink to="/tasks" variant="primary">Topshiriq topish</ButtonLink>}
      />

      <div className="page-width page-body cabinet-grid">
        <div className="cabinet-main">
          <section className="next-step" aria-labelledby="next-step-title">
            <h2 id="next-step-title">{step.title}</h2>
            <p>{step.text}</p>
            <ButtonLink to={step.to} variant="secondary">{step.action}</ButtonLink>
          </section>

          <section className="sheet cabinet-section" aria-labelledby="my-apps-title">
            <div className="section-head">
              <h2 id="my-apps-title">Arizalarim</h2>
              <Link to="/applications" className="text-link">Hammasi</Link>
            </div>
            {applicationsError ? (
              <p className="notice notice-error">{applicationsError}</p>
            ) : (
              <StatStrip
                label="Arizalar holati"
                items={[
                  { label: "Kutilmoqda", value: applicationsLoading ? "…" : counts.pending, tone: "amber" },
                  { label: "Qabul qilindi", value: applicationsLoading ? "…" : counts.accepted, tone: "green" },
                  { label: "Rad etildi", value: applicationsLoading ? "…" : counts.rejected, tone: "red" },
                  { label: "Qaytarib olingan", value: applicationsLoading ? "…" : counts.withdrawn, tone: "muted" },
                ]}
              />
            )}
          </section>

          <section className="cabinet-section-plain" aria-labelledby="for-you-title">
            <div className="section-head">
              <h2 id="for-you-title">Ko'nikmalaringizga mos</h2>
              <Link to="/tasks" className="text-link">Barcha topshiriqlar</Link>
            </div>
            {matchesLoading || applicationsLoading ? (
              <Loader label="Mos topshiriqlar qidirilmoqda..." />
            ) : matchesError ? (
              <p className="notice notice-error">{matchesError}</p>
            ) : forYou.tasks.length === 0 ? (
              <EmptyState title="Hozircha mos topshiriq yo'q">
                {(user.skills ?? "").trim()
                  ? "Ko'nikmalaringizga mos ochiq topshiriq chiqishi bilan shu yerda ko'rinadi."
                  : "Profilingizga ko'nikmalarni yozsangiz, mos topshiriqlar shu yerda chiqadi."}
              </EmptyState>
            ) : (
              <ul className="row-list">
                {forYou.tasks.map((task) => (
                  <li key={task.id} className="sheet sheet-hover task-row">
                    <div className="task-row-main">
                      <h3><Link to={`/tasks/${task.id}`}>{task.title}</Link></h3>
                      <p className="muted">
                        {[task.company_name, categoryLabel(task.category), daysLabel(task.estimated_days)]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    {forYou.showScore && (
                      <Tag tone={task.match_score >= 50 ? "green" : "default"}>{task.match_score}% mos</Tag>
                    )}
                    <span className="task-price">{formatPrice(task.budget_usd)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="cabinet-side">
          <section className="sheet side-card side-card-raised" aria-labelledby="money-title">
            <h2 id="money-title">{DONE_WORK_LABEL}</h2>
            <p className="side-number">{formatPrice(totals.completed)}</p>
            <p className="muted side-note">
              {DONE_WORK_NOTE} Jarayonda: {formatPrice(totals.inProgress)}
            </p>
            <Link to="/earnings" className="text-link">Daromad daftari</Link>
          </section>

          <section className="sheet side-card" aria-labelledby="profile-title">
            <h2 id="profile-title">Profil</h2>
            <p className="muted side-note">{checklist.length} tadan {doneChecks} tasi to'ldirilgan</p>
            <div
              className="progress"
              role="progressbar"
              aria-label="Profil to'liqligi"
              aria-valuemin={0}
              aria-valuemax={checklist.length}
              aria-valuenow={doneChecks}
            >
              <span style={{ width: `${(doneChecks / checklist.length) * 100}%` }} />
            </div>
            <ul className="checklist">
              {checklist.map((check) => (
                <li key={check.label} className={check.done ? "done" : "todo"}>
                  {check.done ? <Check size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
                  {check.label}
                </li>
              ))}
            </ul>
            <Link to="/profile" className="text-link">Profilni ochish</Link>
          </section>
        </aside>
      </div>
    </>
  );
}
