import { describe, expect, it } from "vitest";

import { CATEGORY_LABELS } from "./labels";
import {
  ALL_SKILLS,
  MAX_SKILLS,
  SKILL_CATALOG,
  SKILL_CATEGORIES,
  addSkill,
  canonicalSkill,
  joinSkills,
  normalizeSkills,
  skillKey,
  skillsForCategory,
  POPULAR_SKILLS_LIMIT,
  popularAcrossCategories,
  popularToShow,
  suggestSkills,
} from "./skills";

describe("skill catalogue", () => {
  it("has about 80 skills over every task category", () => {
    expect(Object.keys(SKILL_CATALOG).sort()).toEqual(Object.keys(CATEGORY_LABELS).sort());
    expect(ALL_SKILLS.length).toBeGreaterThanOrEqual(75);
  });

  it("spells every skill once, ignoring case, and without commas", () => {
    const keys = ALL_SKILLS.map(skillKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(ALL_SKILLS.filter((skill) => skill.includes(","))).toEqual([]);
  });
});

describe("canonicalSkill", () => {
  it("uses the catalogue spelling", () => {
    expect(canonicalSkill("fastapi")).toBe("FastAPI");
    expect(canonicalSkill("  node.JS ")).toBe("Node.js");
  });

  it("keeps an unknown skill as typed, trimmed and single-spaced", () => {
    expect(canonicalSkill("  Unity   3D ")).toBe("Unity 3D");
  });
});

describe("addSkill", () => {
  it("adds a skill in canonical spelling", () => {
    expect(addSkill(["Python"], "react").skills).toEqual(["Python", "React"]);
  });

  it("does not repeat a skill in another case", () => {
    const result = addSkill(["FastAPI"], " FASTAPI ");
    expect(result.skills).toEqual(["FastAPI"]);
    expect(result.error).toContain("allaqachon");
  });

  it("ignores empty input without a message", () => {
    expect(addSkill(["Python"], "   ")).toEqual({ skills: ["Python"] });
  });

  it("stops at the count limit", () => {
    const full = Array.from({ length: MAX_SKILLS }, (_, index) => `Skill ${index}`);
    const result = addSkill(full, "Python");
    expect(result.skills).toHaveLength(MAX_SKILLS);
    expect(result.error).toContain(`${MAX_SKILLS}`);
  });

  it("stops before the joined string passes the length limit", () => {
    // "aaaaaaaaaa, bbbbbbbbbb" is 22 characters.
    const result = addSkill(["a".repeat(10)], "b".repeat(10), { maxLength: 21 });
    expect(result.skills).toEqual(["a".repeat(10)]);
    expect(result.error).toBeDefined();
    expect(addSkill(["a".repeat(10)], "b".repeat(10), { maxLength: 22 }).skills).toHaveLength(2);
  });
});

describe("normalizeSkills", () => {
  it("splits, trims, drops empties and repeats, and fixes spelling", () => {
    expect(normalizeSkills(" python, FastAPI ,, fastapi, Unity ")).toEqual(["Python", "FastAPI", "Unity"]);
  });

  it("accepts a list, null and undefined", () => {
    expect(normalizeSkills(["sql", "SQL"])).toEqual(["SQL"]);
    expect(normalizeSkills(null)).toEqual([]);
    expect(normalizeSkills(undefined)).toEqual([]);
  });

  it("keeps at most the limit and within the backend length", () => {
    const many = Array.from({ length: 30 }, (_, index) => `Skill ${index}`).join(",");
    expect(normalizeSkills(many)).toHaveLength(MAX_SKILLS);
    const long = Array.from({ length: 10 }, (_, index) => `${index}`.repeat(150)).join(",");
    expect(joinSkills(normalizeSkills(long, { maxLength: 1000 })).length).toBeLessThanOrEqual(1000);
  });

  it("joins back with comma and space, the format the backend stores", () => {
    expect(joinSkills(normalizeSkills("python,sql"))).toBe("Python, SQL");
  });
});

describe("suggestSkills", () => {
  it("lists prefix matches before inner matches, at most 8", () => {
    const result = suggestSkills("s");
    expect(result.length).toBeLessThanOrEqual(8);
    expect(result[0].toLowerCase().startsWith("s")).toBe(true);
    expect(suggestSkills("script")).toEqual(expect.arrayContaining(["JavaScript", "TypeScript"]));
  });

  it("ignores case and leaves out chosen skills", () => {
    expect(suggestSkills("PYT")).toContain("Python");
    expect(suggestSkills("pyt", ["python"])).not.toContain("Python");
  });

  it("gives nothing for an empty query", () => {
    expect(suggestSkills("   ")).toEqual([]);
  });

  it("honours a smaller limit", () => {
    expect(suggestSkills("a", [], 3)).toHaveLength(3);
  });
});

describe("skillsForCategory", () => {
  it("returns the category's popular skills, cut to the limit", () => {
    expect(skillsForCategory("testing", 6)).toEqual(SKILL_CATALOG.testing.slice(0, 6));
    expect(skillsForCategory("design")).toEqual([...SKILL_CATALOG.design]);
  });

  it("falls back to 'other' for unknown or empty categories", () => {
    expect(skillsForCategory("rocketry")).toEqual([...SKILL_CATALOG.other]);
    expect(skillsForCategory(null)).toEqual([...SKILL_CATALOG.other]);
  });
});

describe("popularAcrossCategories", () => {
  it("takes one skill from each category in turn", () => {
    const list = popularAcrossCategories();
    expect(list.slice(0, 6)).toEqual(SKILL_CATEGORIES.map((category) => SKILL_CATALOG[category][0]));
    expect(new Set(list).size).toBe(ALL_SKILLS.length);
  });
});

describe("popularToShow", () => {
  it("leaves out chosen skills, ignoring case, and keeps the limit", () => {
    const popular = popularAcrossCategories();
    const shown = popularToShow(popular, ["python", "FIGMA"]);
    expect(shown).toHaveLength(POPULAR_SKILLS_LIMIT);
    expect(shown).not.toContain("Python");
    expect(shown).not.toContain("Figma");
  });

  it("fills the freed places with the next skills", () => {
    expect(popularToShow(["A", "B", "C", "D"], ["b"], 2)).toEqual(["A", "C"]);
  });

  it("drops repeats", () => {
    expect(popularToShow(["Go", "go", "SQL"], [])).toEqual(["Go", "SQL"]);
  });
});
