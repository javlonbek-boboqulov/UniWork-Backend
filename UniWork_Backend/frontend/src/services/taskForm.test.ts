import { describe, expect, it } from "vitest";

import {
  BUDGET_OPTIONS,
  DAYS_OPTIONS,
  BUDGET_REQUIRED_MESSAGE,
  EMPTY_TASK_FORM,
  parseWhole,
  TASK_FIELD_ORDER,
  taskFormProblems,
  validateBudget,
  validateTaskDays,
} from "./taskForm";

describe("task form choices", () => {
  it("offers the budget and deadline chips, with the defaults among them", () => {
    expect(BUDGET_OPTIONS.map((option) => option.label)).toEqual(["$50", "$100", "$200", "$500"]);
    expect(DAYS_OPTIONS.map((option) => option.label)).toEqual(["3 kun", "7 kun", "14 kun", "30 kun"]);
    expect(DAYS_OPTIONS.map((option) => option.value)).toContain(String(EMPTY_TASK_FORM.estimated_days));
  });
});

describe("validateBudget", () => {
  it("keeps the backend range of 1 to 1 000 000 whole dollars", () => {
    expect(validateBudget("1")).toBeNull();
    expect(validateBudget("1000000")).toBeNull();
    expect(validateBudget("$1 200")).toBeNull();
    expect(validateBudget("0")).not.toBeNull();
    expect(validateBudget("1000001")).not.toBeNull();
    expect(validateBudget("99.5")).not.toBeNull();
    expect(validateBudget("yuz")).not.toBeNull();
  });
});

describe("validateTaskDays", () => {
  it("keeps the backend range of 1 to 365 days", () => {
    expect(validateTaskDays("1")).toBeNull();
    expect(validateTaskDays("365")).toBeNull();
    expect(validateTaskDays("0")).not.toBeNull();
    expect(validateTaskDays("366")).not.toBeNull();
  });
});

describe("parseWhole", () => {
  it("reads typed amounts with a dollar sign or spaces", () => {
    expect(parseWhole("$1 200")).toBe(1200);
    expect(parseWhole(" 250 ")).toBe(250);
  });
});

describe("budget is the company's choice", () => {
  it("starts a new task with no budget selected", () => {
    expect(EMPTY_TASK_FORM.budget_usd).toBeNull();
  });

  const filled = {
    ...EMPTY_TASK_FORM,
    title: "API testlari",
    description: "Natija: Pytest testlari va qisqa hisobot.",
  };

  it("asks for a budget until one is picked", () => {
    expect(taskFormProblems(filled)).toEqual({ budget: BUDGET_REQUIRED_MESSAGE });
    expect(taskFormProblems({ ...filled, budget_usd: 200 })).toEqual({});
  });

  it("explains empty and short title and description in Uzbek", () => {
    expect(taskFormProblems(EMPTY_TASK_FORM)).toEqual({
      title: "Topshiriq nomini yozing.",
      description: "Tavsifni yozing.",
      budget: BUDGET_REQUIRED_MESSAGE,
    });
    const short = taskFormProblems({ ...filled, title: " Ab ", description: "Qisqa tavsif", budget_usd: 50 });
    expect(short.title).toBe("Kamida 4 ta belgi yozing (hozir 2 ta).");
    expect(short.description).toBe("Kamida 20 ta belgi yozing (hozir 12 ta).");
  });

  it("lists the fields in form order", () => {
    expect(TASK_FIELD_ORDER).toEqual(["title", "description", "budget"]);
  });
});
