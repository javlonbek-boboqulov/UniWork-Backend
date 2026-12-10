export type Role = "student" | "company" | "admin";

/** Where each role lands after login and after a forbidden page. */
export function homePathFor(role: string | undefined): string {
  if (role === "admin") return "/admin/dashboard";
  if (role === "company") return "/company/dashboard";
  return "/dashboard";
}
