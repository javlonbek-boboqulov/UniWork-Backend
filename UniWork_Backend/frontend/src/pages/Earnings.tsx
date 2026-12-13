import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Wallet } from "lucide-react";

import PageBand from "../components/PageBand";
import StatStrip from "../components/StatStrip";
import { ButtonLink, EmptyState, Loader, Tag, type TagTone } from "../components/ui";
import { api, errorMessage } from "../services/api";
import { DONE_WORK_LABEL, DONE_WORK_NOTE, PAYMENT_DIRECT } from "../services/application";
import { type LedgerState, ledgerRows, ledgerTotals } from "../services/cabinet";
import { formatDate, formatPrice } from "../services/labels";
import type { StudentApplication } from "../services/tasks";

const STATE_TAG: Record<LedgerState, { label: string; tone: TagTone }> = {
  in_progress: { label: "Ish jarayonda", tone: "amber" },
  completed: { label: "Bajarildi", tone: "green" },
  cancelled: { label: "Bekor qilingan", tone: "default" },
};

export default function Earnings() {
  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<StudentApplication[]>("/applications/mine")
      .then((data) => setApplications(Array.isArray(data) ? data : []))
      .catch((err) => setError(errorMessage(err, "Ma'lumotlarni yuklab bo'lmadi.")))
      .finally(() => setLoading(false));
  }, []);

  const rows = ledgerRows(applications);
  const totals = ledgerTotals(rows);

  return (
    <>
      <PageBand
        title="Daromad daftari"
        sub={`Qabul qilingan ishlaringiz bitta ro'yxatda. ${DONE_WORK_NOTE}`}
      />

      <div className="page-width page-body cabinet-stack">
        {loading ? (
          <Loader label="Daftar yuklanmoqda..." />
        ) : error ? (
          <EmptyState tone="error" title="Yuklab bo'lmadi">{error}</EmptyState>
        ) : (
          <>
            <StatStrip
              raised
              label="Ishlar summasi"
              items={[
                { label: DONE_WORK_LABEL, value: formatPrice(totals.completed) },
                { label: "Jarayondagi ishlar summasi", value: formatPrice(totals.inProgress), tone: "amber" },
                { label: "Faol topshiriqlar", value: totals.activeCount },
              ]}
            />

            {rows.length === 0 ? (
              <EmptyState
                icon={<Wallet size={24} />}
                title="Daftar hozircha bo'sh"
                action={<ButtonLink to="/tasks" variant="primary">Topshiriq topish</ButtonLink>}
              >
                Arizangiz qabul qilingach, ish shu yerga yoziladi.
              </EmptyState>
            ) : (
              <section className="sheet ledger" aria-labelledby="ledger-title">
                <h2 id="ledger-title">Yozuvlar</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Sana</th>
                        <th scope="col">Topshiriq</th>
                        <th scope="col">Kompaniya</th>
                        <th scope="col">Holat</th>
                        <th scope="col" className="num">Summa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td className="ledger-date">{formatDate(row.date)}</td>
                          <td className="ledger-title"><Link to={`/tasks/${row.taskId}`}>{row.title}</Link></td>
                          <td className="ledger-company">{row.company}</td>
                          <td className="ledger-state"><Tag tone={STATE_TAG[row.state].tone}>{STATE_TAG[row.state].label}</Tag></td>
                          <td className={`num ledger-amount ledger-${row.state}`}>{formatPrice(row.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row" colSpan={4}>Bajarilgan ishlar jami</th>
                        <td className="num ledger-total">{formatPrice(totals.completed)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            )}

            <section className="explain" aria-labelledby="explain-title">
              <h2 id="explain-title">Holatlar nimani bildiradi</h2>
              <p><strong>Ish jarayonda</strong>: arizangiz qabul qilingan, kompaniya natijani kutmoqda.</p>
              <p><strong>Bajarildi</strong>: kompaniya topshiriqni yakunladi. Summa topshiriq byudjeti.</p>
              <p><strong>Onlayn to'lov</strong>: hali ulanmagan. {PAYMENT_DIRECT}</p>
            </section>
          </>
        )}
      </div>
    </>
  );
}
