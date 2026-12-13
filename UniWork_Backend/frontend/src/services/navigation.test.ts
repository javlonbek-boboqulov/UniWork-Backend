import { describe, expect, it } from "vitest";

import { activeTab } from "./navigation";

describe("activeTab", () => {
  it("marks the student's own tab pages", () => {
    expect(activeTab("student", "/dashboard")).toBe("/dashboard");
    expect(activeTab("student", "/tasks")).toBe("/tasks");
    expect(activeTab("student", "/applications")).toBe("/applications");
    expect(activeTab("student", "/profile")).toBe("/profile");
  });

  it("gives pages without a tab to the nearest one", () => {
    expect(activeTab("student", "/earnings")).toBe("/dashboard");
    expect(activeTab("student", "/settings")).toBe("/profile");
    expect(activeTab("student", "/tasks/6")).toBe("/tasks");
  });

  it("does not confuse paths that only start alike", () => {
    expect(activeTab("student", "/tasksearch")).toBeNull();
    expect(activeTab("student", "/earnings-old")).toBeNull();
  });

  it("maps company pages", () => {
    expect(activeTab("company", "/company/dashboard")).toBe("/company/dashboard");
    expect(activeTab("company", "/company/tasks/new")).toBe("/company/tasks/new");
    expect(activeTab("company", "/company/tasks/5/applications")).toBe("/company/dashboard");
    expect(activeTab("company", "/company/tasks/5/edit")).toBe("/company/dashboard");
    expect(activeTab("company", "/settings")).toBe("/profile");
  });

  it("has no tab bar for admins", () => {
    expect(activeTab("admin", "/admin/dashboard")).toBeNull();
  });
});
