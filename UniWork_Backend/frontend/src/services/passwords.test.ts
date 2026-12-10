import { describe, expect, it } from "vitest";

import { passwordFormError } from "./passwords";

describe("passwordFormError", () => {
  it("accepts a valid change", () => {
    expect(passwordFormError("OldPassword1", "NewPassword2", "NewPassword2")).toBeNull();
  });

  it("requires the current password", () => {
    expect(passwordFormError("", "NewPassword2", "NewPassword2")).toMatch(/Joriy parol/);
  });

  it("enforces the backend length limits", () => {
    expect(passwordFormError("OldPassword1", "short", "short")).toMatch(/kamida 8/);
    const long = "x".repeat(129);
    expect(passwordFormError("OldPassword1", long, long)).toMatch(/128/);
  });

  it("requires the confirmation to match", () => {
    expect(passwordFormError("OldPassword1", "NewPassword2", "NewPassword3")).toMatch(/bir xil emas/);
  });

  it("rejects reusing the current password", () => {
    expect(passwordFormError("SamePassword1", "SamePassword1", "SamePassword1")).toMatch(/farq qilishi/);
  });
});
