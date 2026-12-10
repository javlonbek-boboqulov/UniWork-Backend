import { describe, expect, it } from "vitest";

import { homePathFor } from "./roles";

describe("homePathFor", () => {
  it("sends each role to its own dashboard", () => {
    expect(homePathFor("student")).toBe("/dashboard");
    expect(homePathFor("company")).toBe("/company/dashboard");
    expect(homePathFor("admin")).toBe("/admin/dashboard");
  });

  it("falls back to the student dashboard for an unknown role", () => {
    expect(homePathFor(undefined)).toBe("/dashboard");
  });
});
