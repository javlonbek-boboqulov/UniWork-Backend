import { describe, expect, it } from "vitest";

import { isActiveAccepted, taskStatusLabel } from "./statuses";

describe("isActiveAccepted", () => {
  it("counts an accepted application on a live task", () => {
    expect(isActiveAccepted({ status: "accepted", task: { status: "in_progress" } })).toBe(true);
    expect(isActiveAccepted({ status: "accepted", task: { status: "completed" } })).toBe(true);
  });

  it("does not count an accepted application on a cancelled task", () => {
    expect(isActiveAccepted({ status: "accepted", task: { status: "cancelled" } })).toBe(false);
  });

  it("does not count other statuses", () => {
    for (const status of ["pending", "rejected", "withdrawn"]) {
      expect(isActiveAccepted({ status, task: { status: "in_progress" } })).toBe(false);
    }
  });
});

describe("taskStatusLabel", () => {
  it("translates known statuses and passes unknown ones through", () => {
    expect(taskStatusLabel("in_progress")).toBe("Bajarilmoqda");
    expect(taskStatusLabel("something_new")).toBe("something_new");
  });
});
