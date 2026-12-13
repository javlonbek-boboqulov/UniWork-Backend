import { describe, expect, it } from "vitest";

import { PASSWORD_PAGE, forcedPasswordPath, resetBlockedReason } from "./passwordReset";

describe("forcedPasswordPath", () => {
  it("leaves users with their own password alone", () => {
    expect(forcedPasswordPath(false, "/tasks")).toBeNull();
    expect(forcedPasswordPath(undefined, "/dashboard")).toBeNull();
  });

  it("sends a user with a temporary password to Settings", () => {
    expect(forcedPasswordPath(true, "/tasks")).toBe(PASSWORD_PAGE);
    expect(forcedPasswordPath(true, "/admin/dashboard")).toBe(PASSWORD_PAGE);
  });

  it("lets them stay on Settings", () => {
    expect(forcedPasswordPath(true, PASSWORD_PAGE)).toBeNull();
  });
});

describe("resetBlockedReason", () => {
  it("allows students and companies", () => {
    expect(resetBlockedReason({ id: 5, role: "student" }, 1)).toBeNull();
    expect(resetBlockedReason({ id: 6, role: "company" }, 1)).toBeNull();
  });

  it("blocks the admin's own account and other admins", () => {
    expect(resetBlockedReason({ id: 1, role: "admin" }, 1)).toContain("Sozlamalar");
    expect(resetBlockedReason({ id: 2, role: "admin" }, 1)).toContain("adminning");
  });
});
