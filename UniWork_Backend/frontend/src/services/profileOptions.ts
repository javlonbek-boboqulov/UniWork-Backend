/**
 * Choices on the student profile: university, year of study and ready
 * sentences for the bio. study_year is 1-4 for bachelor's years and 5-6
 * for master's (backend users.study_year).
 */
import type { ChoiceOption } from "./choices";

/**
 * Short names students use; anything else goes through "Boshqa…".
 * WIUT is Westminster International University in Tashkent: one entry.
 */
export const UNIVERSITIES: readonly string[] = [
  "TATU", "WIUT", "INHA", "TDTU", "O'zMU", "TDIU", "TTPU", "Webster", "Amity", "MDIST",
];

export const UNIVERSITY_OPTIONS: ChoiceOption[] = UNIVERSITIES.map((name) => ({ value: name, label: name }));

export const UNIVERSITY_MAX_LENGTH = 120;

export const STUDY_YEAR_OPTIONS: ChoiceOption[] = [
  { value: "1", label: "1-kurs" },
  { value: "2", label: "2-kurs" },
  { value: "3", label: "3-kurs" },
  { value: "4", label: "4-kurs" },
  { value: "5", label: "Magistratura" },
];

export function isMasters(year: number | null | undefined): boolean {
  return year === 5 || year === 6;
}

/** 3 -> "3-kurs", 5 -> "Magistratura", 6 -> "Magistratura, 2-yil", none -> "". */
export function studyYearLabel(year: number | null | undefined): string {
  if (!year || year < 1 || year > 6) return "";
  if (year === 6) return "Magistratura, 2-yil";
  if (year === 5) return "Magistratura";
  return `${year}-kurs`;
}

/** "3-kurs · TATU" for the applicant card; "" when neither is given. */
export function studyInfo(university: string | null | undefined, year: number | null | undefined): string {
  return [studyYearLabel(year), university?.trim() ?? ""].filter(Boolean).join(" · ");
}

function listJoin(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} va ${items[items.length - 1]}`;
}

/** Three opening sentences for the bio, built from what the profile already says. */
export function bioStarters(profile: {
  university?: string | null;
  studyYear?: number | null;
  skills?: readonly string[];
}): string[] {
  const university = profile.university?.trim() ?? "";
  const year = profile.studyYear ?? null;

  let intro: string;
  if (isMasters(year)) intro = university ? `${university} magistratura talabasiman.` : "Magistratura talabasiman.";
  else if (year) intro = university ? `${year}-kurs ${university} talabasiman.` : `${year}-kurs talabasiman.`;
  else intro = university ? `${university} talabasiman.` : "Universitet talabasiman.";

  const top = (profile.skills ?? []).slice(0, 3);
  const skills = top.length
    ? `Asosan ${listJoin(top)} bilan ishlayman.`
    : "Yangi texnologiyalarni tez o'rganaman.";

  return [intro, skills, "Real loyihalarda amaliy tajriba orttirmoqchiman."];
}

/** Adds a sentence to the end of a text once, separated by a space. */
export function appendSentence(text: string, sentence: string, maxLength = 2000): string {
  const base = text.trimEnd();
  if (base.includes(sentence)) return text;
  const next = base ? `${base} ${sentence}` : sentence;
  return next.length > maxLength ? text : next;
}
