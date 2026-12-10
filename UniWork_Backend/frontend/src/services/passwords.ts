// Same limits as the backend's PasswordStr (8 to 128 characters).
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

/** Checked in the browser before anything is sent; the backend checks again. */
export function passwordFormError(current: string, next: string, confirm: string): string | null {
  if (!current) return "Joriy parolni kiriting.";
  if (next.length < MIN_PASSWORD) {
    return `Yangi parol kamida ${MIN_PASSWORD} ta belgidan iborat bo‘lishi kerak.`;
  }
  if (next.length > MAX_PASSWORD) {
    return `Yangi parol ${MAX_PASSWORD} ta belgidan oshmasligi kerak.`;
  }
  if (next !== confirm) return "Yangi parol va tasdiqlash bir xil emas.";
  if (next === current) return "Yangi parol joriy paroldan farq qilishi kerak.";
  return null;
}
