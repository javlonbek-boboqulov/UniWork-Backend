/**
 * Register form checks, in Uzbek, with the backend's RegisterRequest limits
 * (full_name 2–120, password 8–128, a valid email). The form uses noValidate,
 * so these replace the browser's English bubbles; the backend checks again.
 */
export type RegisterValues = { name: string; email: string; password: string; role: "student" | "company" };
export type RegisterField = "name" | "email" | "password";
export type FieldErrors<F extends string> = Partial<Record<F, string>>;

export const NAME_MIN = 2;
export const NAME_MAX = 120;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

// One "@", something on both sides and a dot in the domain: enough to catch
// typos; the backend's EmailStr has the last word.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailProblem(email: string): string | null {
  const value = email.trim();
  if (!value) return "Email manzilini yozing.";
  if (!EMAIL_SHAPE.test(value)) return "Email manzili to'liq emas. Masalan: ism@example.com.";
  return null;
}

export function registerProblems(values: RegisterValues): FieldErrors<RegisterField> {
  const problems: FieldErrors<RegisterField> = {};
  const name = values.name.trim();
  const company = values.role === "company";
  if (!name) problems.name = company ? "Kompaniya nomini yozing." : "Ism va familiyangizni yozing.";
  else if (name.length < NAME_MIN) problems.name = `Kamida ${NAME_MIN} ta belgi yozing.`;
  else if (name.length > NAME_MAX) problems.name = `Ko'pi bilan ${NAME_MAX} ta belgi.`;

  const email = emailProblem(values.email);
  if (email) problems.email = email;

  if (!values.password) problems.password = "Parol yozing.";
  else if (values.password.length < PASSWORD_MIN) {
    problems.password = `Parol kamida ${PASSWORD_MIN} ta belgidan iborat bo'lsin (hozir ${values.password.length} ta).`;
  } else if (values.password.length > PASSWORD_MAX) problems.password = `Parol ko'pi bilan ${PASSWORD_MAX} ta belgi.`;
  return problems;
}

/** The first field (in form order) that has a problem, or null. */
export function firstProblem<F extends string>(order: readonly F[], problems: FieldErrors<F>): F | null {
  return order.find((field) => problems[field]) ?? null;
}
