import { describe, expect, it } from "vitest";

import {
  READY_PHRASES,
  composeCoverLetter,
  daysOptions,
  matchedSkills,
  validateDays,
} from "./application";

describe("composeCoverLetter", () => {
  it("gives an empty letter when nothing is chosen", () => {
    expect(composeCoverLetter({})).toBe("");
    expect(composeCoverLetter({ matchedSkills: [], start: null, days: "", phrases: [], extra: "   " })).toBe("");
  });

  it("writes greeting, facts and phrases as paragraphs", () => {
    const letter = composeCoverLetter({
      matchedSkills: ["Python", "FastAPI", "SQL"],
      start: "this_week",
      days: 7,
      phrases: [READY_PHRASES[0], READY_PHRASES[3]],
    });
    expect(letter).toBe(
      "Assalomu alaykum!\n\n" +
        "Bu topshiriq uchun kerakli ko'nikmalardan menda Python, FastAPI va SQL bor. " +
        "Ishni shu hafta boshlay olaman. Topshiriqni 7 kunda bajaraman.\n\n" +
        "Talablarni diqqat bilan o'qib chiqdim. Savollaringizga tez javob beraman."
    );
  });

  it("uses values typed under 'Boshqa' as given", () => {
    const letter = composeCoverLetter({ start: " dushanbadan ", days: "ikki hafta ichida", phrases: ["Portfoliom bor"] });
    expect(letter).toContain("Ishni boshlash vaqti: dushanbadan.");
    expect(letter).toContain("Bajarish muddati: ikki hafta ichida.");
    expect(letter).toContain("Portfoliom bor.");
    expect(composeCoverLetter({ days: "10" })).toContain("Topshiriqni 10 kunda bajaraman.");
  });

  it("does not repeat skills or phrases, ignoring case and spacing", () => {
    const letter = composeCoverLetter({
      matchedSkills: ["Python", "python ", "SQL"],
      phrases: ["Tez ishlayman.", "tez  ishlayman", "Tez ishlayman"],
    });
    expect(letter.match(/Python/g)).toHaveLength(1);
    expect(letter.match(/ishlayman/gi)).toHaveLength(1);
    expect(letter).toContain("menda Python va SQL bor.");
  });

  it("does not end a typed value with two full stops", () => {
    expect(composeCoverLetter({ start: "ertaga." })).toContain("Ishni boshlash vaqti: ertaga.");
    expect(composeCoverLetter({ start: "ertaga." })).not.toContain("..");
  });

  it("keeps the student's own words last", () => {
    const letter = composeCoverLetter({ days: 3, extra: "  GitHub: github.com/aziza  " });
    expect(letter.endsWith("\n\nGitHub: github.com/aziza")).toBe(true);
  });
});

describe("matchedSkills", () => {
  it("keeps task skills the student has, ignoring case, once each", () => {
    expect(matchedSkills(["Python", "FastAPI", "Docker", "python"], ["fastapi", "PYTHON", "Figma"]))
      .toEqual(["Python", "FastAPI"]);
  });

  it("is empty when either side is empty", () => {
    expect(matchedSkills([], ["Python"])).toEqual([]);
    expect(matchedSkills(["Python"], [])).toEqual([]);
  });
});

describe("daysOptions", () => {
  it("puts the task's deadline first and does not repeat it", () => {
    expect(daysOptions(7).map((option) => option.label)).toEqual(["7 kun (muddat)", "3 kun", "14 kun"]);
    expect(daysOptions(10).map((option) => option.value)).toEqual(["10", "3", "7", "14"]);
  });

  it("works without a deadline", () => {
    expect(daysOptions(null).map((option) => option.value)).toEqual(["3", "7", "14"]);
  });
});

describe("validateDays", () => {
  it("accepts whole days from 1 to 365", () => {
    expect(validateDays("1")).toBeNull();
    expect(validateDays(" 365 ")).toBeNull();
    expect(validateDays("0")).not.toBeNull();
    expect(validateDays("366")).not.toBeNull();
    expect(validateDays("2.5")).not.toBeNull();
    expect(validateDays("bir hafta")).not.toBeNull();
  });
});
