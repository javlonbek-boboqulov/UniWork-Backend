/**
 * The ?next= target after login, only if it is a path inside this app.
 * "//evil.example", "/\\evil.example" and absolute URLs are refused, so the
 * login page cannot be used to send someone to another site.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  // Browsers drop tabs and newlines in URLs: "/\t/evil" would become "//evil".
  if ([...value].some((char) => char.charCodeAt(0) < 32)) return null;
  return value;
}
