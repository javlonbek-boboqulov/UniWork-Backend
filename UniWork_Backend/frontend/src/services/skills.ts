/**
 * The skill catalogue behind SkillPicker: popular skills by task category,
 * plus the rules a skill list follows before it goes to the backend as one
 * comma-separated string (users.skills, tasks.skills_required).
 */
import type { Category } from "./labels";

export const SKILL_CATALOG: Record<Category, readonly string[]> = {
  development: [
    "Python", "JavaScript", "TypeScript", "React", "Node.js", "FastAPI", "Django", "Flask",
    "Java", "Spring", "Kotlin", "Swift", "Flutter", "Go", "PHP", "Laravel",
    "C#", ".NET", "C++", "HTML", "CSS", "Tailwind CSS", "Vue.js", "Next.js",
    "REST API", "GraphQL", "Git", "Docker", "Linux", "Telegram bot",
  ],
  design: [
    "Figma", "UI dizayn", "UX tadqiqot", "Prototiplash", "Adobe Photoshop", "Adobe Illustrator",
    "Logo dizayn", "Brending", "Motion dizayn", "Mobil ilova dizayni",
  ],
  testing: [
    "Qo'lda testlash", "Pytest", "Selenium", "Playwright", "Cypress", "Jest",
    "Postman", "API testlash", "Test-keyslar yozish", "Yuklama testlash",
  ],
  data: [
    "SQL", "PostgreSQL", "MySQL", "MongoDB", "Pandas", "NumPy", "Excel", "Power BI",
    "Tableau", "Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "NLP", "Statistika",
  ],
  content: [
    "Kopirayting", "SMM", "Tarjima (ingliz)", "Tarjima (rus)", "Maqola yozish", "SEO",
    "Video montaj", "Fotografiya", "Canva", "Texnik yozuv",
  ],
  other: [
    "Ingliz tili", "Rus tili", "Loyiha boshqaruvi", "Jira", "Notion", "Ma'lumot kiritish",
  ],
};

export const SKILL_CATEGORIES = Object.keys(SKILL_CATALOG) as Category[];

export const ALL_SKILLS: readonly string[] = SKILL_CATEGORIES.flatMap((category) => SKILL_CATALOG[category]);

/** A student's profile holds at most this many skills. */
export const MAX_SKILLS = 20;
/** users.skills is limited to 2000 characters; tasks.skills_required to 1000. */
export const PROFILE_SKILLS_MAX_LENGTH = 2000;
export const TASK_SKILLS_MAX_LENGTH = 1000;

const SEPARATOR = ", ";

const byKey = new Map(ALL_SKILLS.map((skill) => [skillKey(skill), skill]));

/** Comparison key: case and inner spacing do not make two skills different. */
export function skillKey(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

/** "  fastapi " -> "FastAPI"; an unknown skill keeps the user's spelling, trimmed. */
export function canonicalSkill(value: string): string {
  const tidy = value.trim().replace(/\s+/g, " ");
  return byKey.get(skillKey(tidy)) ?? tidy;
}

export function joinSkills(skills: readonly string[]): string {
  return skills.join(SEPARATOR);
}

export type SkillLimits = { max?: number; maxLength?: number };

export type AddResult = { skills: string[]; error?: string };

/**
 * Adds one skill. Returns the list unchanged (with a message) when the skill
 * is empty, already there, or would break the count or length limit.
 */
export function addSkill(current: readonly string[], value: string, limits: SkillLimits = {}): AddResult {
  const { max = MAX_SKILLS, maxLength = PROFILE_SKILLS_MAX_LENGTH } = limits;
  const skill = canonicalSkill(value);
  if (!skill) return { skills: [...current] };
  if (current.some((item) => skillKey(item) === skillKey(skill))) {
    return { skills: [...current], error: `"${skill}" allaqachon qo'shilgan.` };
  }
  if (current.length >= max) {
    return { skills: [...current], error: `Ko'pi bilan ${max} ta ko'nikma qo'shish mumkin.` };
  }
  const next = [...current, skill];
  if (joinSkills(next).length > maxLength) {
    return { skills: [...current], error: "Ko'nikmalar ro'yxati juda uzun bo'lib ketdi." };
  }
  return { skills: next };
}

/**
 * A comma-separated string (or a list) as clean skills: trimmed, canonical
 * spelling, no repeats ignoring case, cut to the count and length limits.
 */
export function normalizeSkills(value: string | readonly string[] | null | undefined, limits: SkillLimits = {}): string[] {
  const raw = typeof value === "string" ? value.split(",") : [...(value ?? [])];
  let skills: string[] = [];
  for (const item of raw) {
    const result = addSkill(skills, item, limits);
    skills = result.skills;
  }
  return skills;
}

/**
 * Up to `limit` catalogue skills for a typed query: those starting with it
 * first, then those containing it. Already chosen skills are left out.
 */
export function suggestSkills(query: string, exclude: readonly string[] = [], limit = 8): string[] {
  const term = skillKey(query);
  if (!term) return [];
  const taken = new Set(exclude.map(skillKey));
  const starts: string[] = [];
  const contains: string[] = [];
  for (const skill of ALL_SKILLS) {
    const key = skillKey(skill);
    if (taken.has(key)) continue;
    if (key.startsWith(term)) starts.push(skill);
    else if (key.includes(term)) contains.push(skill);
  }
  return [...starts, ...contains].slice(0, limit);
}

/** Popular skills of one task category; unknown categories give "other". */
export function skillsForCategory(category: string | null | undefined, limit?: number): string[] {
  const list = SKILL_CATALOG[(category && Object.hasOwn(SKILL_CATALOG, category) ? category : "other") as Category];
  return list.slice(0, limit ?? list.length);
}

/** SkillPicker shows at most this many popular skills; the rest are found by search. */
export const POPULAR_SKILLS_LIMIT = 12;

/**
 * The whole catalogue taken one skill per category in turn, so the first
 * dozen cover every category instead of only "development".
 */
export function popularAcrossCategories(): string[] {
  const lists = SKILL_CATEGORIES.map((category) => SKILL_CATALOG[category]);
  const longest = Math.max(...lists.map((list) => list.length));
  const result: string[] = [];
  for (let index = 0; index < longest; index += 1) {
    for (const list of lists) if (index < list.length) result.push(list[index]);
  }
  return result;
}

/**
 * Popular skills to offer under the picker: the ones not chosen yet (case
 * ignored), without repeats, at most `limit`. A chosen skill shows only once,
 * as a chip above the field.
 */
export function popularToShow(
  popular: readonly string[],
  chosen: readonly string[],
  limit = POPULAR_SKILLS_LIMIT,
): string[] {
  const seen = new Set(chosen.map(skillKey));
  const result: string[] = [];
  for (const skill of popular) {
    if (result.length >= limit) break;
    const key = skillKey(skill);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(skill);
  }
  return result;
}
