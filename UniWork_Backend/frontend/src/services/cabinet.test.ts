import { describe, expect, it } from "vitest";

import {
  companyTaskCounts,
  countByStatus,
  dashboardMatches,
  ledgerRows,
  ledgerTotals,
  nextStep,
  profileChecklist,
  sortCompanyTasks,
} from "./cabinet";
import type { CompanyTask, StudentApplication } from "./tasks";

function application(id: number, status: StudentApplication["status"], taskStatus: string, budget = 100): StudentApplication {
  return {
    id,
    task_id: id * 10,
    status,
    created_at: "2026-12-10T09:00:00Z",
    task: { id: id * 10, title: `Task ${id}`, status: taskStatus, budget_usd: budget, company_name: "Acme" },
  };
}

function companyTask(id: number, status: string, pending: number): CompanyTask {
  return { id, title: `T${id}`, status, applications_count: pending, pending_applications: pending };
}

describe("countByStatus", () => {
  it("counts every status and the total", () => {
    const counts = countByStatus([{ status: "pending" }, { status: "pending" }, { status: "withdrawn" }]);
    expect(counts).toEqual({ all: 3, pending: 2, accepted: 0, rejected: 0, withdrawn: 1 });
  });
});

describe("profileChecklist and nextStep", () => {
  const none = countByStatus([]);

  it("asks for skills first, then bio, then a first application", () => {
    expect(nextStep({ skills: "", bio: "" }, none).to).toBe("/profile");
    expect(nextStep({ skills: "", bio: "" }, none).title).toContain("ko'nikma");
    expect(nextStep({ skills: "Python", bio: " " }, none).title).toContain("bio");
    expect(nextStep({ skills: "Python", bio: "Talaba" }, none).title).toContain("birinchi arizangizni");
    expect(nextStep({ skills: "Python", bio: "Talaba" }, countByStatus([{ status: "pending" }])).to).toBe("/tasks");
  });

  it("marks what is done", () => {
    const checks = profileChecklist({ full_name: "Aziza", skills: "Python, SQL", bio: null });
    expect(checks.map((check) => check.done)).toEqual([true, false, true, false]);
    expect(checks[2].label).toBe("Ko'nikmalar (2 ta)");
  });

  it("counts university and year as one item, done only with both", () => {
    const study = (university: string | null, study_year: number | null) =>
      profileChecklist({ full_name: "Aziza", university, study_year })[1];
    expect(study("TATU", 3)).toEqual({ label: "Universitet va kurs (3-kurs · TATU)", done: true });
    expect(study("TATU", null)).toEqual({ label: "Kurs ko'rsatilmagan", done: false });
    expect(study(null, 5)).toEqual({ label: "Universitet ko'rsatilmagan", done: false });
    expect(study("  ", null)).toEqual({ label: "Universitet va kurs ko'rsatilmagan", done: false });
  });
});

describe("ledger", () => {
  it("keeps accepted applications and reads the state from the task", () => {
    const rows = ledgerRows([
      application(1, "accepted", "in_progress", 90),
      application(2, "accepted", "completed", 120),
      application(3, "accepted", "cancelled", 50),
      application(4, "pending", "open"),
      application(5, "rejected", "in_progress"),
    ]);
    expect(rows.map((row) => [row.id, row.state])).toEqual([
      [1, "in_progress"],
      [2, "completed"],
      [3, "cancelled"],
    ]);
    expect(ledgerTotals(rows)).toEqual({ completed: 120, inProgress: 90, activeCount: 1 });
  });
});

describe("company tasks", () => {
  it("counts new applications only on open tasks", () => {
    const tasks = [companyTask(1, "open", 2), companyTask(2, "in_progress", 1), companyTask(3, "completed", 0)];
    expect(companyTaskCounts(tasks)).toEqual({ newApplications: 2, open: 1, inProgress: 1, completed: 1 });
  });

  it("puts tasks waiting for review first and keeps the rest in order", () => {
    const tasks = [companyTask(1, "open", 0), companyTask(2, "completed", 0), companyTask(3, "open", 4), companyTask(4, "open", 0)];
    expect(sortCompanyTasks(tasks).map((task) => task.id)).toEqual([3, 1, 2, 4]);
  });
});

describe("dashboardMatches", () => {
  const task = (id: number, match_score: number) => ({ id, match_score });

  it("leaves out tasks the student already applied to", () => {
    const result = dashboardMatches([task(5, 33), task(6, 33), task(3, 33), task(4, 20)], [{ task_id: 5 }, { task_id: 1 }]);
    expect(result.tasks.map((t) => t.id)).toEqual([6, 3, 4]);
  });

  it("leaves out tasks that share no skill with the profile", () => {
    expect(dashboardMatches([task(1, 33), task(2, 0)], []).tasks.map((t) => t.id)).toEqual([1]);
  });

  it("keeps at most three", () => {
    expect(dashboardMatches([1, 2, 3, 4, 5].map((id) => task(id, 50)), []).tasks).toHaveLength(3);
  });

  it("hides the percentage when every row has the same one", () => {
    expect(dashboardMatches([task(1, 33), task(2, 33)], []).showScore).toBe(false);
    expect(dashboardMatches([task(1, 33)], []).showScore).toBe(false);
    expect(dashboardMatches([task(1, 66), task(2, 33)], []).showScore).toBe(true);
  });

  it("decides on the rows that are shown", () => {
    // 66 is dropped (applied), so the remaining equal scores are hidden.
    expect(dashboardMatches([task(1, 66), task(2, 33), task(3, 33)], [{ task_id: 1 }]).showScore).toBe(false);
  });
});
