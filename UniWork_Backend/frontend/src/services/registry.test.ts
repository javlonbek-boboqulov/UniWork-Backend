import { describe, expect, it } from "vitest";

import {
  CHECK_MARK,
  NOT_FOUND_TEXT,
  type RegistryCheck,
  approveConfirmText,
  importResultText,
  mismatchedFields,
  overallVerdict,
  problemPlace,
  registryFileProblem,
  registryStatusLabel,
  stirProblem,
} from "./registry";

const allMatch: RegistryCheck = {
  overall: "match",
  fields: { legal_name: "match", registered_on: "match", director_name: "match", status: "match", legal_address: "match" },
  entry: null,
};

const partial: RegistryCheck = {
  ...allMatch,
  overall: "partial",
  fields: { ...allMatch.fields, director_name: "mismatch", status: "mismatch" },
};

const notFound: RegistryCheck = {
  overall: "not_found",
  fields: { legal_name: "missing", registered_on: "missing", director_name: "missing", status: "missing", legal_address: "missing" },
  entry: null,
};

describe("check marks", () => {
  it("pairs each sign with a word", () => {
    expect(CHECK_MARK.match).toMatchObject({ sign: "✅", label: "mos", tone: "green" });
    expect(CHECK_MARK.mismatch).toMatchObject({ sign: "⚠️", label: "mos emas", tone: "amber" });
    expect(CHECK_MARK.missing).toMatchObject({ sign: "—", label: "reyestrda yo'q" });
  });
});

describe("overallVerdict", () => {
  it("is green when everything matches", () => {
    expect(overallVerdict(allMatch)).toEqual({ label: "Reyestr bilan mos", tone: "green", text: "Hamma maydon mos va kompaniya faol." });
  });

  it("names the differing fields when partial", () => {
    const verdict = overallVerdict(partial);
    expect(verdict.tone).toBe("amber");
    expect(verdict.text).toBe("Mos kelmaydi: Rahbar, Faoliyat holati.");
  });

  it("asks for a manual check when the STIR is not in the register", () => {
    expect(overallVerdict(notFound)).toEqual({ label: "Reyestrda yo'q", tone: "red", text: NOT_FOUND_TEXT });
    expect(NOT_FOUND_TEXT).toContain("stat.uz");
  });
});

describe("approveConfirmText", () => {
  it("asks plainly when the register agrees", () => {
    expect(approveConfirmText("Acme", allMatch)).toBe('"Acme" kompaniyasini tasdiqlaysizmi? U topshiriq joylay oladi.');
  });

  it("lists what disagrees", () => {
    expect(approveConfirmText("Acme", partial)).toContain("Diqqat: reyestr bilan mos kelmaydi: Rahbar, Faoliyat holati.");
  });

  it("warns when the STIR is not found", () => {
    expect(approveConfirmText("Acme", notFound)).toContain("bu STIR reyestrda topilmadi");
  });

  it("asks plainly while the check is not loaded", () => {
    expect(approveConfirmText("Acme", null)).not.toContain("Diqqat");
  });
});

describe("helpers", () => {
  it("lists mismatched fields in display order", () => {
    expect(mismatchedFields(partial)).toEqual(["Rahbar", "Faoliyat holati"]);
    expect(mismatchedFields(allMatch)).toEqual([]);
  });

  it("summarises an import", () => {
    expect(importResultText({ added: 2, updated: 1, problems: [], problems_total: 0, source: "a.csv" })).toBe(
      "2 ta qo'shildi, 1 ta yangilandi",
    );
    expect(importResultText({ added: 0, updated: 0, problems: [], problems_total: 3, source: "a.csv" })).toBe(
      "0 ta qo'shildi, 0 ta yangilandi, 3 ta muammo",
    );
  });

  it("labels register statuses", () => {
    expect(registryStatusLabel("active")).toBe("Faol");
    expect(registryStatusLabel("liquidated")).toBe("Tugatilgan");
    expect(registryStatusLabel("inactive")).toBe("Faoliyatsiz");
  });

  it("checks the file before upload", () => {
    expect(registryFileProblem(null)).toBe("CSV faylni tanlang.");
    expect(registryFileProblem(new File(["x"], "reyestr.xlsx"))).toBe("Fayl .csv bo'lishi kerak.");
    expect(registryFileProblem(new File([], "reyestr.csv"))).toBe("Fayl bo'sh.");
    expect(registryFileProblem(new File(["a"], "REYESTR.CSV"))).toBeNull();
  });

  it("checks a STIR", () => {
    expect(stirProblem(" 999000111 ")).toBeNull();
    expect(stirProblem("12345")).toContain("9 ta raqam");
  });

  it("names where a problem is", () => {
    expect(problemPlace({ line: 3, reason: "x", level: "error" })).toBe("3-qator");
    expect(problemPlace({ line: 0, reason: "x", level: "error" })).toBe("Butun fayl");
  });
});
