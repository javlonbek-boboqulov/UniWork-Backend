import { describe, expect, it } from "vitest";

import {
  CATEGORY_OPTIONS,
  applicationStatusLabel,
  categoryLabel,
  daysLabel,
  formatDate,
  formatPrice,
  isShortDeadline,
  roleLabel,
  splitSkills,
  taskStatusLabel,
} from "./labels";

describe("categoryLabel", () => {
  it("translates every backend category", () => {
    expect(categoryLabel("testing")).toBe("Testlash");
    expect(categoryLabel("design")).toBe("Dizayn");
    expect(categoryLabel("development")).toBe("Dasturlash");
    expect(categoryLabel("data")).toBe("Data va AI");
    expect(categoryLabel("content")).toBe("Kontent");
    expect(categoryLabel("other")).toBe("Boshqa");
  });

  it("never shows a raw value for unknown or empty input", () => {
    expect(categoryLabel("robotics")).toBe("Boshqa");
    expect(categoryLabel("")).toBe("Boshqa");
    expect(categoryLabel(undefined)).toBe("Boshqa");
    expect(categoryLabel("toString")).toBe("Boshqa");
  });

  it("lists the filter options in Uzbek", () => {
    expect(CATEGORY_OPTIONS.map((option) => option.label)).toEqual([
      "Dasturlash", "Dizayn", "Testlash", "Data va AI", "Kontent", "Boshqa",
    ]);
  });
});

describe("roleLabel", () => {
  it("translates roles", () => {
    expect(roleLabel("student")).toBe("Talaba");
    expect(roleLabel("company")).toBe("Kompaniya");
    expect(roleLabel("admin")).toBe("Administrator");
    expect(roleLabel("ghost")).toBe("Foydalanuvchi");
  });
});

describe("status labels", () => {
  it("translates task and application statuses", () => {
    expect(taskStatusLabel("in_progress")).toBe("Bajarilmoqda");
    expect(taskStatusLabel("open")).toBe("Ochiq");
    expect(applicationStatusLabel("pending")).toBe("Kutilmoqda");
    expect(applicationStatusLabel("accepted")).toBe("Qabul qilindi");
  });

  it("passes unknown statuses through", () => {
    expect(taskStatusLabel("archived")).toBe("archived");
  });
});

describe("formatDate", () => {
  it("formats as day-month, year in Uzbek", () => {
    expect(formatDate("2026-12-10")).toBe("10-dekabr, 2026");
    expect(formatDate("2026-01-03")).toBe("3-yanvar, 2026");
    expect(formatDate(new Date(2026, 8, 1))).toBe("1-sentabr, 2026");
  });

  it("reads a bare date as a local date (no day shift)", () => {
    for (let month = 1; month <= 12; month += 1) {
      const iso = `2026-${String(month).padStart(2, "0")}-01`;
      expect(formatDate(iso).startsWith("1-")).toBe(true);
    }
  });

  it("accepts a full timestamp from the API", () => {
    const value = new Date(2026, 11, 10, 9, 30).toISOString();
    expect(formatDate(value)).toBe("10-dekabr, 2026");
  });

  it("returns an empty string for missing or invalid input", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("not a date")).toBe("");
  });
});

describe("formatPrice", () => {
  it("prefixes dollars and groups thousands", () => {
    expect(formatPrice(180)).toBe("$180");
    expect(formatPrice(1200)).toBe("$1 200");
    expect(formatPrice(1000000)).toBe("$1 000 000");
    expect(formatPrice(undefined)).toBe("$0");
  });
});

describe("days and skills", () => {
  it("labels days and flags short deadlines", () => {
    expect(daysLabel(7)).toBe("7 kun");
    expect(daysLabel(undefined)).toBe("Muddat ko'rsatilmagan");
    expect(isShortDeadline(3)).toBe(true);
    expect(isShortDeadline(4)).toBe(false);
    expect(isShortDeadline(undefined)).toBe(false);
  });

  it("splits a comma list and drops blanks", () => {
    expect(splitSkills("Python, FastAPI , ,SQL")).toEqual(["Python", "FastAPI", "SQL"]);
    expect(splitSkills(null)).toEqual([]);
  });
});
