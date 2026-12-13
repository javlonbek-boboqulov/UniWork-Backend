import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";

import Logo from "../components/Logo";
import { Button, ButtonLink, Stamp, Tag } from "../components/ui";
import { api, getStoredUser, getToken } from "../services/api";
import { categoryLabel, daysLabel, formatPrice } from "../services/labels";
import { homePathFor } from "../services/roles";

type Audience = "student" | "company";

type PublicStats = {
  open_tasks: number;
  companies: number;
  students: number;
  completed_tasks: number;
};

const COPY: Record<Audience, { lead: string; steps: { title: string; text: string }[] }> = {
  student: {
    lead:
      "Kompaniyalarning kichik, haqiqiy topshiriqlarini bajaring. Tajriba, portfolio va birinchi daromad: hammasi bitta daftarda.",
    steps: [
      { title: "Profil to'ldiring", text: "Ko'nikmalaringizni yozing: mos topshiriqlar shu asosda saralanadi." },
      { title: "Ariza yuboring", text: "Topshiriqni tanlang va kompaniyaga qisqa xat yozing." },
      { title: "Muhrni oling", text: "Qabul qilinsa, ishni bajarasiz va natija portfolioingizga qo'shiladi." },
    ],
  },
  company: {
    lead:
      "Kichik vazifalarni talabalarga bering. Arizalar keladi, profilni ko'rasiz va eng mos talabani qabul qilasiz.",
    steps: [
      { title: "Topshiriq joylang", text: "Vazifa, byudjet va muddatni yozing. Admin kompaniyangizni tasdiqlaydi." },
      { title: "Arizalarni ko'ring", text: "Har bir talabaning ko'nikmalari va xatini bir joyda solishtiring." },
      { title: "Qabul qiling", text: "Bitta arizani qabul qiling, qolganlari avtomatik yopiladi." },
    ],
  },
};

const STAT_ITEMS: { key: keyof PublicStats; label: string }[] = [
  { key: "open_tasks", label: "ochiq topshiriq" },
  { key: "companies", label: "kompaniya" },
  { key: "students", label: "talaba" },
  { key: "completed_tasks", label: "bajarilgan topshiriq" },
];

function audienceFrom(value: string | null): Audience {
  return value === "company" ? "company" : "student";
}

function PlatformStats() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<PublicStats>("/stats/public", { token: null, signal: controller.signal })
      .then(setStats)
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === "AbortError")) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  // No made-up numbers: if the API does not answer, the block is not shown.
  if (failed) return null;

  return (
    <dl className="landing-stats" aria-busy={stats ? undefined : true} aria-label="Platforma statistikasi">
      {STAT_ITEMS.map(({ key, label }) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{stats ? stats[key].toLocaleString("ru-RU") : <span className="skeleton landing-stat-skeleton" />}</dd>
        </div>
      ))}
    </dl>
  );
}

function SampleSheets() {
  return (
    <div className="landing-desk" aria-label="Namuna: topshiriq kartalari shunday ko'rinadi">
      <article className="sheet landing-sheet landing-sheet-one sheet-drop" style={{ "--drop-delay": ".15s" } as React.CSSProperties}>
        <span className="landing-sheet-note">Namuna</span>
        <p className="landing-sheet-title">Landing sahifa uchun mobil dizayn</p>
        <p className="landing-sheet-price">{formatPrice(120)}</p>
        <div className="landing-sheet-tags">
          <Tag>{categoryLabel("design")}</Tag>
          <Tag>{daysLabel(5)}</Tag>
        </div>
      </article>
      <article className="sheet landing-sheet landing-sheet-two sheet-drop" style={{ "--drop-delay": ".35s" } as React.CSSProperties}>
        <span className="landing-sheet-note">Namuna</span>
        <p className="landing-sheet-title">API uchun avtomatik testlar</p>
        <p className="landing-sheet-price">{formatPrice(180)}</p>
        <div className="landing-sheet-tags">
          <Tag>{categoryLabel("testing")}</Tag>
          <Tag tone="red">{daysLabel(3)}</Tag>
        </div>
        <Stamp status="accepted" animate announce={false} className="landing-stamp" />
      </article>
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const audience = audienceFrom(params.get("role"));
  const [query, setQuery] = useState("");

  const signedIn = Boolean(getToken());
  const storedRole = getStoredUser<{ role?: string }>()?.role;
  const copy = COPY[audience];

  function chooseAudience(next: Audience) {
    setParams(next === "student" ? {} : { role: next }, { replace: true });
  }

  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    const target = term ? `/tasks?q=${encodeURIComponent(term)}` : "/tasks";
    navigate(signedIn ? target : `/login?next=${encodeURIComponent(target)}`);
  }

  return (
    <div className="landing grid-paper">
      <header className="landing-header page-width">
        <Logo />

        <div className="segment" role="group" aria-label="Kim uchun">
          <button type="button" aria-pressed={audience === "student"} onClick={() => chooseAudience("student")}>
            Talabaman
          </button>
          <button type="button" aria-pressed={audience === "company"} onClick={() => chooseAudience("company")}>
            Kompaniyaman
          </button>
        </div>

        <nav className="landing-header-actions" aria-label="Hisob">
          {signedIn ? (
            <ButtonLink to={homePathFor(storedRole)} variant="primary" size="sm">
              Kabinetga o'tish
            </ButtonLink>
          ) : (
            <>
              <Link to="/login" className="landing-login">Kirish</Link>
              <ButtonLink to={`/register?role=${audience}`} variant="accent" size="sm" className="landing-header-cta">
                Ro'yxatdan o'tish
              </ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="landing-hero page-width">
          <div className="landing-copy">
            <span className="eyebrow-label">
              {audience === "student" ? "Talabalar uchun" : "Kompaniyalar uchun"}
            </span>
            <h1>Daftardagi bilim — endi haqiqiy topshiriqda.</h1>
            <p className="landing-lead">{copy.lead}</p>

            {audience === "student" ? (
              <>
                <form className="landing-search" role="search" onSubmit={search}>
                  <label htmlFor="landing-q" className="visually-hidden">Topshiriq qidirish</label>
                  <Search size={20} aria-hidden="true" className="landing-search-icon" />
                  <input
                    id="landing-q"
                    className="input"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Masalan: Python, dizayn, test"
                  />
                  <Button type="submit" variant="accent">Qidirish</Button>
                </form>
                {!signedIn && (
                  <p className="landing-note">
                    Qidiruv natijalarini ko'rish uchun tizimga kirasiz, keyin shu yerga qaytasiz.
                  </p>
                )}
              </>
            ) : (
              <div className="landing-actions">
                <ButtonLink
                  to={signedIn && storedRole === "company" ? "/company/tasks/new" : "/register?role=company"}
                  variant="accent"
                >
                  Topshiriq joylash <ArrowRight size={18} aria-hidden="true" />
                </ButtonLink>
                {!signedIn && <ButtonLink to="/login" variant="secondary">Kirish</ButtonLink>}
              </div>
            )}

            <PlatformStats />
          </div>

          <SampleSheets />
        </section>

        <section className="landing-steps-band" aria-labelledby="steps-title">
          <div className="page-width">
            <h2 id="steps-title">Qanday ishlaydi</h2>
            <ol className="landing-steps">
              {copy.steps.map((step, index) => (
                <li key={step.title} className="sheet">
                  <span className="landing-step-number" aria-hidden="true">{index + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="landing-footer page-width">
        <Logo />
        <p>Talabalar va kompaniyalar uchun kichik topshiriqlar platformasi.</p>
        <small>© 2026 UniWork</small>
      </footer>
    </div>
  );
}
