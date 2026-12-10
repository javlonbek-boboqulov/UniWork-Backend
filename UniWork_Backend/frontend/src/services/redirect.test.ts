import { describe, expect, it } from "vitest";

import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps paths inside the app", () => {
    expect(safeNextPath("/tasks?q=python")).toBe("/tasks?q=python");
    expect(safeNextPath("/tasks/3")).toBe("/tasks/3");
  });

  it("refuses other sites and empty values", () => {
    for (const value of ["//evil.example", "/\\evil.example", "https://evil.example", "tasks", "", null, undefined, "/\ttasks", "/\t/evil.example"]) {
      expect(safeNextPath(value)).toBeNull();
    }
  });
});
