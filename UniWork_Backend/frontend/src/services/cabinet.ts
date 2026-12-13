/**
 * Pure helpers for the signed-in pages (dashboard, applications, earnings,
 * company tasks), kept out of the components so they can be tested.
 */
import { studyInfo } from "./profileOptions";
import type { ApplicationStatus } from "./statuses";
import type { CompanyTask, StudentApplication } from "./tasks";

export type StatusCounts = Record<ApplicationStatus, number> & { all: number };

export function countByStatus(applications: { status: ApplicationStatus }[]): StatusCounts {
  const counts: StatusCounts = { all: applications.length, pending: 0, accepted: 0, rejected: 0, withdrawn: 0 };
  for (const application of applications) counts[application.status] += 1;
  return counts;
}

export type ProfileCheck = { label: string; done: boolean };

/** What a student still has to fill in; companies read the bio first. */
export function profileChecklist(user: {
  full_name?: string | null;
  skills?: string | null;
  bio?: string | null;
  university?: string | null;
  study_year?: number | null;
}): ProfileCheck[] {
  const skills = (user.skills ?? "").split(",").map((skill) => skill.trim()).filter(Boolean);
  const university = user.university?.trim() ?? "";
  const year = user.study_year ?? null;
  // Companies see "3-kurs · TATU" under the name, so both count as one item.
  let study: ProfileCheck;
  if (university && year) study = { label: `Universitet va kurs (${studyInfo(university, year)})`, done: true };
  else if (university) study = { label: "Kurs ko'rsatilmagan", done: false };
  else if (year) study = { label: "Universitet ko'rsatilmagan", done: false };
  else study = { label: "Universitet va kurs ko'rsatilmagan", done: false };
  return [
    { label: "Ism va email", done: Boolean(user.full_name?.trim()) },
    study,
    { label: skills.length ? `Ko'nikmalar (${skills.length} ta)` : "Ko'nikmalar yozilmagan", done: skills.length > 0 },
    { label: user.bio?.trim() ? "Bio yozilgan" : "Bio yozilmagan", done: Boolean(user.bio?.trim()) },
  ];
}

export type NextStep = { title: string; text: string; to: string; action: string };

/** The one thing worth doing next, in order of importance. */
export function nextStep(
  user: { skills?: string | null; bio?: string | null },
  counts: StatusCounts,
): NextStep {
  if (!(user.skills ?? "").trim()) {
    return {
      title: "Keyingi qadam: ko'nikmalaringizni yozing",
      text: "AI Matching ko'nikmalar bo'yicha topshiriq tanlaydi. Ular bo'lmasa, mos topshiriqlarni ko'rsata olmaydi.",
      to: "/profile",
      action: "Ko'nikma qo'shish",
    };
  }
  if (!(user.bio ?? "").trim()) {
    return {
      title: "Keyingi qadam: profilga bio qo'shing",
      text: "Kompaniyalar arizani ko'rganda avval bio'ni o'qiydi. 2–3 gapda kimligingiz va nimani yaxshi bilishingizni yozing.",
      to: "/profile",
      action: "Profilni to'ldirish",
    };
  }
  if (counts.all === 0) {
    return {
      title: "Keyingi qadam: birinchi arizangizni yuboring",
      text: "Profilingiz tayyor. Ko'nikmalaringizga mos topshiriqni tanlang va kompaniyaga qisqa xat yozing.",
      to: "/tasks",
      action: "Topshiriq tanlash",
    };
  }
  return {
    title: "Yangi topshiriqlarni ko'rib chiqing",
    text: "Ko'proq ariza yuborgan talaba tezroq tajriba to'playdi. Ro'yxat har kuni yangilanadi.",
    to: "/tasks",
    action: "Topshiriqlarga o'tish",
  };
}

export type LedgerState = "in_progress" | "completed" | "cancelled";

export type LedgerRow = {
  id: number;
  taskId: number;
  date: string;
  title: string;
  company: string;
  amount: number;
  state: LedgerState;
};

/** Accepted applications become ledger rows; the task's status sets the row. */
export function ledgerRows(applications: StudentApplication[]): LedgerRow[] {
  return applications
    .filter((application) => application.status === "accepted")
    .map((application) => {
      const status = application.task.status;
      const state: LedgerState =
        status === "completed" ? "completed" : status === "cancelled" ? "cancelled" : "in_progress";
      return {
        id: application.id,
        taskId: application.task_id,
        date: application.created_at,
        title: application.task.title,
        company: application.task.company_name || "Kompaniya",
        amount: application.task.budget_usd ?? 0,
        state,
      };
    });
}

export function ledgerTotals(rows: LedgerRow[]) {
  const sum = (state: LedgerState) =>
    rows.filter((row) => row.state === state).reduce((total, row) => total + row.amount, 0);
  return {
    completed: sum("completed"),
    inProgress: sum("in_progress"),
    activeCount: rows.filter((row) => row.state === "in_progress").length,
  };
}

export function companyTaskCounts(tasks: CompanyTask[]) {
  return {
    newApplications: tasks.reduce((total, task) => total + (task.status === "open" ? task.pending_applications : 0), 0),
    open: tasks.filter((task) => task.status === "open").length,
    inProgress: tasks.filter((task) => task.status === "in_progress").length,
    completed: tasks.filter((task) => task.status === "completed").length,
  };
}

/** Tasks with unreviewed applications first, then the rest as the API sent them. */
export function sortCompanyTasks(tasks: CompanyTask[]): CompanyTask[] {
  const waiting = (task: CompanyTask) => (task.status === "open" && task.pending_applications > 0 ? 0 : 1);
  return tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => waiting(a.task) - waiting(b.task) || a.index - b.index)
    .map(({ task }) => task);
}

/** The dashboard shows this many "Ko'nikmalaringizga mos" tasks. */
export const DASHBOARD_MATCHES = 3;

/**
 * Recommendations for the dashboard: tasks that share at least one skill
 * with the profile (score above 0) and that the student has not applied to
 * (any status, withdrawn included, since it cannot be sent again), at most
 * `limit`. The match percentage is shown only when it tells the tasks apart:
 * the same number on every row says nothing.
 */
export function dashboardMatches<T extends { id: number; match_score: number }>(
  matches: readonly T[],
  applications: readonly { task_id: number }[],
  limit = DASHBOARD_MATCHES,
): { tasks: T[]; showScore: boolean } {
  const applied = new Set(applications.map((application) => application.task_id));
  const tasks = matches.filter((task) => task.match_score > 0 && !applied.has(task.id)).slice(0, limit);
  const showScore = new Set(tasks.map((task) => task.match_score)).size > 1;
  return { tasks, showScore };
}
