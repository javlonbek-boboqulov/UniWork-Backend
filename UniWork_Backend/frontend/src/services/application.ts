/**
 * The quick application: the student picks, the letter writes itself.
 * composeCoverLetter turns the picks into a plain Uzbek letter that the
 * student can still edit before sending.
 */
import type { ChoiceOption } from "./choices";
import { skillKey } from "./skills";

export const START_OPTIONS: ChoiceOption[] = [
  { value: "today", label: "Bugun" },
  { value: "this_week", label: "Shu hafta" },
  { value: "next_week", label: "Keyingi hafta" },
];

const START_SENTENCES: Record<string, string> = {
  today: "Ishni bugun boshlay olaman.",
  this_week: "Ishni shu hafta boshlay olaman.",
  next_week: "Ishni keyingi hafta boshlay olaman.",
};

/** The task's own deadline first (the default), then 3 / 7 / 14 days. */
export function daysOptions(taskDays?: number | null): ChoiceOption[] {
  const options: ChoiceOption[] = [];
  if (taskDays && taskDays > 0) options.push({ value: String(taskDays), label: `${taskDays} kun (muddat)` });
  for (const days of [3, 7, 14]) {
    if (days !== taskDays) options.push({ value: String(days), label: `${days} kun` });
  }
  return options;
}

export const READY_PHRASES: readonly string[] = [
  "Talablarni diqqat bilan o'qib chiqdim.",
  "O'xshash loyihada ishlaganman.",
  "Natijani bosqichma-bosqich ko'rsatib boraman.",
  "Savollaringizga tez javob beraman.",
  "Ishni toza va tushunarli qilib topshiraman.",
  "Izohlaringiz bo'yicha tuzatishga tayyorman.",
];

export const PHRASE_OPTIONS: ChoiceOption[] = READY_PHRASES.map((phrase) => ({ value: phrase, label: phrase }));

/** Task skills the student also has, in the task's spelling and order. */
export function matchedSkills(taskSkills: readonly string[], profileSkills: readonly string[]): string[] {
  const mine = new Set(profileSkills.map(skillKey));
  const seen = new Set<string>();
  return taskSkills.filter((skill) => {
    const key = skillKey(skill);
    if (!key || !mine.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Days typed under "Boshqa…": a whole number the task form also allows. */
export function validateDays(text: string): string | null {
  const days = Number(text.trim());
  return Number.isInteger(days) && days >= 1 && days <= 365 ? null : "1 dan 365 gacha butun son kiriting.";
}

function tidy(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function sentence(text: string): string {
  const value = tidy(text);
  return /[.!?]$/.test(value) ? value : `${value}.`;
}

function listJoin(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} va ${items[items.length - 1]}`;
}

function uniqueBy<T>(items: readonly T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export type CoverLetterInput = {
  matchedSkills?: readonly string[];
  /** A START_OPTIONS value or text typed under "Boshqa…". */
  start?: string | null;
  /** Number of days, or text typed under "Boshqa…". */
  days?: string | number | null;
  phrases?: readonly string[];
  extra?: string;
};

/**
 * The letter: a greeting, one paragraph of facts (skills, start, days), one
 * of the chosen phrases, then the student's own words. Nothing chosen gives
 * "", so an empty letter is never sent as just a greeting.
 */
export function composeCoverLetter({ matchedSkills: skills = [], start, days, phrases = [], extra = "" }: CoverLetterInput): string {
  const facts: string[] = [];

  const uniqueSkills = uniqueBy(skills.map(tidy), skillKey);
  if (uniqueSkills.length) {
    facts.push(`Bu topshiriq uchun kerakli ko'nikmalardan menda ${listJoin(uniqueSkills)} bor.`);
  }

  const startText = tidy(start ?? "");
  if (startText) {
    facts.push(START_SENTENCES[startText] ?? `Ishni boshlash vaqti: ${sentence(startText).replace(/\.$/, "")}.`);
  }

  const daysText = tidy(String(days ?? ""));
  if (daysText) {
    const count = Number(daysText);
    facts.push(
      Number.isInteger(count) && count > 0
        ? `Topshiriqni ${count} kunda bajaraman.`
        : `Bajarish muddati: ${sentence(daysText).replace(/\.$/, "")}.`
    );
  }

  const chosen = uniqueBy(phrases.map(tidy).filter(Boolean).map(sentence), (item) => item.toLocaleLowerCase("en-US"));
  const own = extra.trim();

  const paragraphs = [facts.join(" "), chosen.join(" "), own].filter(Boolean);
  if (!paragraphs.length) return "";
  return ["Assalomu alaykum!", ...paragraphs].join("\n\n");
}

/** How a task is paid; the same words as the note on the earnings page. */
export const PAYMENT_DIRECT = "To'lov kompaniya bilan to'g'ridan-to'g'ri kelishiladi.";
export const PAYMENT_NOTE = `${PAYMENT_DIRECT} UniWork onlayn to'lov qilmaydi.`;

/**
 * What the "earnings" sums are: budgets of completed tasks, not money that
 * reached the student (UniWork does not pay out).
 */
export const DONE_WORK_LABEL = "Bajarilgan ishlar summasi";
export const DONE_WORK_NOTE = "Bu bajarilgan topshiriqlar byudjeti, to'langan pul emas.";
