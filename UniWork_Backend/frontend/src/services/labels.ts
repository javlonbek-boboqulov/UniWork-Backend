/**
 * Every user-facing label for a backend value lives here, so cards never
 * show a raw English enum ("testing", "student", "in_progress").
 *
 * Apostrophe: plain ' (U+0027) everywhere, e.g. "Ma'lumot", "o'rganish".
 */

export const CATEGORY_LABELS = {
  development: "Dasturlash",
  design: "Dizayn",
  testing: "Testlash",
  data: "Data va AI",
  content: "Kontent",
  other: "Boshqa",
} as const;

export type Category = keyof typeof CATEGORY_LABELS;

/** Filter options in display order. */
export const CATEGORY_OPTIONS = (Object.keys(CATEGORY_LABELS) as Category[]).map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));

export const ROLE_LABELS = {
  student: "Talaba",
  company: "Kompaniya",
  admin: "Administrator",
} as const;

export const TASK_STATUS_LABELS = {
  open: "Ochiq",
  in_progress: "Bajarilmoqda",
  completed: "Yakunlangan",
  cancelled: "Bekor qilingan",
} as const;

export const APPLICATION_STATUS_LABELS = {
  pending: "Kutilmoqda",
  accepted: "Qabul qilindi",
  rejected: "Rad etildi",
  withdrawn: "Qaytarib olingan",
} as const;

function lookup(map: Record<string, string>, value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  return Object.hasOwn(map, value) ? map[value] : fallback;
}

/** Unknown or empty categories read as "Boshqa", never the raw value. */
export function categoryLabel(value: string | null | undefined): string {
  return lookup(CATEGORY_LABELS, value, CATEGORY_LABELS.other);
}

export function roleLabel(value: string | null | undefined): string {
  return lookup(ROLE_LABELS, value, "Foydalanuvchi");
}

/** Unknown statuses pass through unchanged so a new backend state is visible. */
export function taskStatusLabel(value: string): string {
  return lookup(TASK_STATUS_LABELS, value, value);
}

export function applicationStatusLabel(value: string): string {
  return lookup(APPLICATION_STATUS_LABELS, value, value);
}

const MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];

/**
 * "10-dekabr, 2026". A bare date ("2026-12-10") is read as a local date so
 * it does not shift a day in time zones west of UTC. Invalid input gives "".
 */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else {
    const bare = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    date = bare ? new Date(Number(bare[1]), Number(bare[2]) - 1, Number(bare[3])) : new Date(value);
  }
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getDate()}-${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
}

/** Budget in whole US dollars: "$180", "$1 200". */
export function formatPrice(usd: number | null | undefined): string {
  const amount = Math.max(0, Math.round(usd ?? 0));
  return `$${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

export function daysLabel(days: number | null | undefined): string {
  return days ? `${days} kun` : "Muddat ko'rsatilmagan";
}

/** Tasks this short are flagged in red on the cards. */
export const SHORT_DEADLINE_DAYS = 3;

export function isShortDeadline(days: number | null | undefined): boolean {
  return typeof days === "number" && days > 0 && days <= SHORT_DEADLINE_DAYS;
}

/** "Python, FastAPI ," -> ["Python", "FastAPI"] */
export function splitSkills(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
}
