import { describe, expect, it } from "vitest";

import { emailProblem, firstProblem, registerProblems } from "./registerForm";

const ok = { name: "Ali Valiyev", email: "ali@example.com", password: "kuchliparol1", role: "student" as const };

describe("registerProblems", () => {
  it("accepts a complete form", () => {
    expect(registerProblems(ok)).toEqual({});
  });

  it("names every empty field in Uzbek", () => {
    expect(registerProblems({ ...ok, name: " ", email: "", password: "" })).toEqual({
      name: "Ism va familiyangizni yozing.",
      email: "Email manzilini yozing.",
      password: "Parol yozing.",
    });
    expect(registerProblems({ ...ok, name: "", role: "company" }).name).toBe("Kompaniya nomini yozing.");
  });

  it("explains a short name and a short password", () => {
    expect(registerProblems({ ...ok, name: "A" }).name).toBe("Kamida 2 ta belgi yozing.");
    expect(registerProblems({ ...ok, password: "123" }).password).toBe(
      "Parol kamida 8 ta belgidan iborat bo'lsin (hozir 3 ta)."
    );
  });

  it("catches an unfinished email", () => {
    for (const email of ["ali@", "ali", "ali@example", "a li@example.com"]) {
      expect(emailProblem(email)).toBe("Email manzili to'liq emas. Masalan: ism@example.com.");
    }
    expect(emailProblem(" ali@example.com ")).toBeNull();
  });
});

describe("firstProblem", () => {
  it("returns the first field in form order", () => {
    expect(firstProblem(["name", "email", "password"], { password: "x", email: "y" })).toBe("email");
    expect(firstProblem(["name", "email"], {})).toBeNull();
  });
});
