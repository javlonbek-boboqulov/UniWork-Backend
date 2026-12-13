import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BriefcaseBusiness, ChevronDown, RefreshCw, Search, SlidersHorizontal, Sparkles } from "lucide-react";

import QuickApply from "../components/QuickApply";

import { Button, ButtonLink, EmptyState, Loader, Stamp, Tag } from "../components/ui";
import { ApiError, api, errorMessage } from "../services/api";
import { revealAndFocus } from "../services/reveal";
import {
  CATEGORY_OPTIONS,
  categoryLabel,
  daysLabel,
  formatPrice,
  isShortDeadline,
} from "../services/labels";
import {
  type MatchTask,
  type MyApplication,
  type Task,
  useMyApplications,
  resultsCountText,
  withdrawConfirmText,
} from "../services/tasks";

type Mode = "all" | "matching";

/**
 * GET /tasks/ returns only open tasks (status defaults to "open") and at
 * most 20 of them (the default limit). When the page is full there may be
 * more, so the heading must not present 20 as the total.
 */
const TASKS_PAGE_SIZE = 20;

const TASKS_LOAD_ERROR = "Topshiriqlarni yuklab bo'lmadi. Qayta urinib ko'ring.";

function openTasksText(count: number): string {
  return count >= TASKS_PAGE_SIZE
    ? `Eng yangi ${count} ta ochiq topshiriq`
    : `${count} ta ochiq topshiriq`;
}

function parseBudget(value: string): number | null {
  if (!value.trim()) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export default function Tasks() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";

  const [tasks, setTasks] = useState<Task[]>([]);
  const [matches, setMatches] = useState<MatchTask[]>([]);
  const [mode, setMode] = useState<Mode>("all");
  const [categories, setCategories] = useState<string[]>([]);
  const [budgetFrom, setBudgetFrom] = useState("");
  const [budgetTo, setBudgetTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [matchingLoaded, setMatchingLoaded] = useState(false);
  // GET /tasks/matching/me answers 400 when the profile has no skills.
  const [needsSkills, setNeedsSkills] = useState(false);

  const mine = useMyApplications(true);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");
  // The card whose application panel is open (one at a time).
  const [applyOpen, setApplyOpen] = useState<number | null>(null);
  // The card whose new stamp gets focus once it has rendered.
  const revealId = useRef<number | null>(null);

  // Sets state only after the request answers, so the mount effect does
  // not set state synchronously; loadTasks (buttons) resets first.
  const fetchTasks = useCallback(
    () =>
      api
        .get<Task[] | { items?: Task[] }>("/tasks/")
        .then((data) => setTasks(Array.isArray(data) ? data : data.items || []))
        // One plain sentence whatever the cause; "Qayta urinish" sits under it.
        .catch(() => setError(TASKS_LOAD_ERROR))
        .finally(() => setLoading(false)),
    []
  );

  function loadTasks() {
    setLoading(true);
    setError("");
    fetchTasks();
    mine.reload();
  }

  async function loadMatching() {
    setLoading(true);
    setError("");
    setNeedsSkills(false);

    try {
      const data = await api.get<MatchTask[]>("/tasks/matching/me");
      setMatches(Array.isArray(data) ? data : []);
      setMatchingLoaded(true);
    } catch (err) {
      setNeedsSkills(err instanceof ApiError && err.status === 400);
      setError(errorMessage(err, "AI Matching natijalarini yuklab bo'lmadi."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Matching results load the first time the user opens that tab.
  function showMatching() {
    setMode("matching");
    if (!matchingLoaded) {
      loadMatching();
    }
  }

  function setSearch(value: string) {
    setParams(value ? { q: value } : {}, { replace: true });
  }

  function toggleCategory(value: string) {
    setCategories((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    );
  }

  function clearFilters() {
    setSearch("");
    setCategories([]);
    setBudgetFrom("");
    setBudgetTo("");
  }

  function applied(created: MyApplication) {
    setActionError("");
    mine.remember(created);
    setFresh((current) => new Set(current).add(created.task_id));
    setApplyOpen(null);
    revealId.current = created.task_id;
  }

  // The panel (and the button that had focus) is gone: focus the row that
  // now holds the stamp and bring it into view, or the success happens
  // above the viewport and focus falls to <body>.
  useEffect(() => {
    const id = revealId.current;
    if (id === null || !mine.byTask.has(id)) return;
    revealId.current = null;
    revealAndFocus(document.getElementById(`task-${id}-status`));
  }, [mine.byTask]);

  async function withdraw(application: MyApplication) {
    const task = tasks.find((item) => item.id === application.task_id);
    if (!window.confirm(withdrawConfirmText(task?.title ?? `Topshiriq #${application.task_id}`))) return;

    setWithdrawingId(application.id);
    setActionError("");
    try {
      const updated = await api.post<MyApplication>(`/applications/${application.id}/withdraw`);
      mine.remember({ ...application, status: updated.status });
      setFresh((current) => new Set(current).add(application.task_id));
    } catch (err) {
      setActionError(errorMessage(err, "Arizani qaytarib olib bo'lmadi."));
    } finally {
      setWithdrawingId(null);
    }
  }

  const minBudget = parseBudget(budgetFrom);
  const maxBudget = parseBudget(budgetTo);
  const activeFilters = categories.length + (minBudget !== null ? 1 : 0) + (maxBudget !== null ? 1 : 0);

  const filteredTasks = useMemo(() => {
    const source: Task[] = mode === "matching" ? matches : tasks;
    const term = search.trim().toLowerCase();

    return source.filter((task) => {
      const matchesSearch = !term || [
        task.title,
        task.description,
        categoryLabel(task.category),
        task.skills_required,
        task.company_name,
      ].some((value) => value?.toLowerCase().includes(term));
      const matchesCategory = categories.length === 0 || categories.includes(task.category ?? "other");
      const budget = task.budget_usd ?? 0;
      const matchesBudget =
        (minBudget === null || budget >= minBudget) && (maxBudget === null || budget <= maxBudget);
      return matchesSearch && matchesCategory && matchesBudget;
    });
  }, [tasks, matches, search, categories, minBudget, maxBudget, mode]);

  const matchById = useMemo(() => new Map(matches.map((item) => [item.id, item])), [matches]);

  return (
    <>
      <section className="page-band grid-paper">
        <div className="page-width">
          <div className="page-band-inner">
            <div>
              <h1>Topshiriqlar</h1>
              {/* No count while the list failed to load: "0 ta" would be wrong. */}
              {!(error && mode === "all") && (
                <p className="page-band-sub">
                  {loading && tasks.length === 0 ? "Yuklanmoqda..." : openTasksText(tasks.length)}
                </p>
              )}
            </div>
            <Button
              variant="secondary"
              iconOnly
              onClick={mode === "matching" ? loadMatching : loadTasks}
              disabled={loading}
              aria-label="Ro'yxatni yangilash"
              title="Yangilash"
            >
              <RefreshCw size={20} aria-hidden="true" />
            </Button>
          </div>

          <form className="tasks-search" role="search" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="tasks-q" className="visually-hidden">Topshiriq qidirish</label>
            <Search size={20} aria-hidden="true" className="tasks-search-icon" />
            <input
              id="tasks-q"
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nomi yoki ko'nikma bo'yicha"
            />
          </form>

          <div className="tasks-modes" role="group" aria-label="Ko'rinish">
            <button type="button" aria-pressed={mode === "all"} onClick={() => setMode("all")}>
              <BriefcaseBusiness size={18} aria-hidden="true" /> Barchasi
            </button>
            <button type="button" aria-pressed={mode === "matching"} onClick={showMatching}>
              <Sparkles size={18} aria-hidden="true" /> AI Matching
            </button>
          </div>
        </div>
      </section>

      <div className="page-width page-body tasks-layout">
        <Button
          variant="secondary"
          className="tasks-filter-toggle"
          aria-expanded={filtersOpen}
          aria-controls="tasks-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          Filtrlar{activeFilters > 0 ? ` (${activeFilters})` : ""}
        </Button>

        <aside id="tasks-filters" className={`tasks-filters${filtersOpen ? " open" : ""}`} aria-label="Filtrlar">
          <fieldset>
            <legend>Yo'nalish</legend>
            <div className="chips">
              {CATEGORY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="chip"
                  aria-pressed={categories.includes(option.value)}
                  onClick={() => toggleCategory(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Byudjet, $</legend>
            <div className="budget-range">
              <label>
                <span>dan</span>
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={budgetFrom}
                  onChange={(event) => setBudgetFrom(event.target.value)}
                  placeholder="0"
                />
              </label>
              <label>
                <span>gacha</span>
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={budgetTo}
                  onChange={(event) => setBudgetTo(event.target.value)}
                  placeholder="1000"
                />
              </label>
            </div>
          </fieldset>

          {activeFilters > 0 && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>Filtrlarni tozalash</Button>
          )}
        </aside>

        <section className="tasks-results">
          {/* The only live region of the list: screen readers hear the count
              after a load or a filter change, not every card again. Kept in
              the DOM (empty while loading) so the change is announced. */}
          <p className="visually-hidden" role="status" aria-live="polite">
            {loading || error ? "" : resultsCountText(filteredTasks.length, mode === "matching")}
          </p>
          {mode === "matching" && !loading && !error && (
            <p className="tasks-matching-note">
              <Sparkles size={18} aria-hidden="true" />
              Profilingizdagi ko'nikmalar asosida saralangan topshiriqlar.
            </p>
          )}

          {mine.error && <p className="notice notice-error" role="alert">{mine.error}</p>}
          {actionError && <p className="notice notice-error" role="alert">{actionError}</p>}

          {loading ? (
            <Loader label={mode === "matching" ? "Mos topshiriqlar qidirilmoqda..." : "Topshiriqlar yuklanmoqda..."} />
          ) : error ? (
            <EmptyState
              tone="error"
              title={mode === "matching" ? "Yuklab bo'lmadi" : "Ro'yxat ochilmadi"}
              action={
                <>
                  {mode === "matching" && needsSkills && (
                    <ButtonLink to="/profile" variant="secondary">Profilga o'tish</ButtonLink>
                  )}
                  <Button onClick={mode === "matching" ? loadMatching : loadTasks}>Qayta urinish</Button>
                </>
              }
            >
              {error}
            </EmptyState>
          ) : filteredTasks.length === 0 ? (
            <EmptyState
              icon={<BriefcaseBusiness size={24} />}
              title="Topshiriqlar topilmadi"
              action={<Button variant="secondary" onClick={clearFilters}>Filtrlarni tozalash</Button>}
            >
              {mode === "matching"
                ? "Hozircha ko'nikmalaringizga mos ochiq topshiriq yo'q."
                : "Qidiruv yoki filtrlarni o'zgartirib ko'ring."}
            </EmptyState>
          ) : (
            <ul className="task-list">
              {filteredTasks.map((task) => {
                const match = mode === "matching" ? matchById.get(task.id) : undefined;
                const application = mine.byTask.get(task.id);
                return (
                  <li key={task.id}>
                    <article className="sheet sheet-hover task-card" aria-labelledby={`task-${task.id}-title`}>
                      <div className="task-card-head">
                        <h2 id={`task-${task.id}-title`}>
                          <Link to={`/tasks/${task.id}`}>{task.title}</Link>
                        </h2>
                        <p className="task-price">{formatPrice(task.budget_usd)}</p>
                      </div>

                      <p className="task-card-text">
                        {task.description || "Tavsif berilmagan."}
                      </p>

                      <div
                        className="tag-row task-card-status"
                        id={`task-${task.id}-status`}
                        tabIndex={application ? -1 : undefined}
                      >
                        <Tag>{categoryLabel(task.category)}</Tag>
                        <Tag tone={isShortDeadline(task.estimated_days) ? "red" : "default"}>
                          {daysLabel(task.estimated_days)}
                        </Tag>
                        {match && <Tag tone="green">{match.match_score}% mos</Tag>}
                        {application && (
                          <Stamp
                            status={application.status}
                            animate={fresh.has(task.id)}
                            className="task-card-stamp"
                          />
                        )}
                      </div>

                      {match && (
                        <div className="match-box">
                          <p>{match.match_reason}</p>
                          {match.matched_skills.length > 0 && (
                            <p><strong>Mos ko'nikmalar:</strong> {match.matched_skills.join(", ")}</p>
                          )}
                          {match.missing_skills.length > 0 && (
                            <p><strong>O'rganish kerak:</strong> {match.missing_skills.join(", ")}</p>
                          )}
                        </div>
                      )}

                      <div className="task-card-foot">
                        <span className="task-company">{task.company_name || "Kompaniya"}</span>
                        <div className="task-card-actions">
                          <ButtonLink to={`/tasks/${task.id}`} variant="secondary" size="sm">Batafsil</ButtonLink>
                          {application ? (
                            application.status === "pending" && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => withdraw(application)}
                                disabled={withdrawingId === application.id}
                              >
                                {withdrawingId === application.id ? "Qaytarilmoqda..." : "Qaytarib olish"}
                              </Button>
                            )
                          ) : (
                            mine.loaded && (
                              <Button
                                variant="accent"
                                size="sm"
                                className="apply-toggle"
                                aria-expanded={applyOpen === task.id}
                                aria-controls={`apply-${task.id}`}
                                onClick={() => setApplyOpen((open) => (open === task.id ? null : task.id))}
                              >
                                Ariza berish
                                <ChevronDown size={16} aria-hidden="true" />
                              </Button>
                            )
                          )}
                        </div>
                      </div>

                      {applyOpen === task.id && !application && (
                        <div
                          id={`apply-${task.id}`}
                          className="task-card-apply"
                          onKeyDown={(event) => {
                            // A field that handles Escape itself ("Boshqa…") prevents the default.
                            if (event.key !== "Escape" || event.defaultPrevented) return;
                            event.preventDefault();
                            setApplyOpen(null);
                            document.querySelector<HTMLElement>(`[aria-controls="apply-${task.id}"]`)?.focus();
                          }}
                        >
                          <QuickApply
                            task={task}
                            idPrefix={`apply-${task.id}`}
                            onApplied={applied}
                            onConflict={(message) => {
                              setActionError(message);
                              mine.reload();
                            }}
                          />
                        </div>
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
