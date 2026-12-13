/**
 * Admin-issued temporary passwords (POST /users/admin/users/{id}/reset-password).
 *
 * A user holding one must set their own password before anything else: the
 * API answers 403 on every other route, and the app sends them to Settings.
 */
export const PASSWORD_PAGE = "/settings";

/** Where a signed-in user must go first, or null when they may stay. */
export function forcedPasswordPath(mustChange: boolean | undefined, pathname: string): string | null {
  if (!mustChange) return null;
  return pathname === PASSWORD_PAGE ? null : PASSWORD_PAGE;
}

export type ResettableUser = { id: number; role: string };

/** Why the admin cannot reset this user's password here, or null when they can. */
export function resetBlockedReason(target: ResettableUser, adminId: number): string | null {
  if (target.id === adminId) return "O'z parolingizni Sozlamalar sahifasida o'zgartiring.";
  if (target.role === "admin") return "Boshqa adminning parolini tiklab bo'lmaydi.";
  return null;
}
