import { describe, expect, it } from "vitest";

import {
  EMPTY_VERIFICATION,
  VERIFICATION_PAGE,
  companyGatePath,
  formatFileSize,
  verificationErrors,
} from "./companyVerification";

const VALID = {
  legal_name: "\"Acme Soft\" MChJ",
  stir: "305123456",
  registered_on: "2019-03-15",
  legal_address: "Toshkent, Yunusobod tumani",
  director_name: "Alisher Karimov",
  phone: "+998 (90) 123-45-67",
  website: "https://acme.uz",
};
const TODAY = new Date("2026-12-14T12:00:00");
const pdf = (size = 1000) => new File([new Uint8Array(size)], "guvohnoma.pdf", { type: "application/pdf" });

describe("companyGatePath", () => {
  it("keeps an unapproved company on the verification page", () => {
    expect(companyGatePath({ role: "company", company_status: "pending" }, "/company/dashboard")).toBe(VERIFICATION_PAGE);
    expect(companyGatePath({ role: "company", company_status: "rejected" }, "/profile")).toBe(VERIFICATION_PAGE);
  });

  it("lets it open the form and Settings", () => {
    expect(companyGatePath({ role: "company", company_status: "pending" }, VERIFICATION_PAGE)).toBeNull();
    expect(companyGatePath({ role: "company", company_status: "pending" }, "/settings")).toBeNull();
  });

  it("leaves approved companies and other roles alone", () => {
    expect(companyGatePath({ role: "company", company_status: "approved" }, "/company/dashboard")).toBeNull();
    expect(companyGatePath({ role: "student" }, "/tasks")).toBeNull();
    expect(companyGatePath({ role: "admin" }, "/admin/dashboard")).toBeNull();
  });
});

describe("verificationErrors", () => {
  it("accepts a complete form", () => {
    expect(verificationErrors(VALID, pdf(), TODAY)).toEqual({});
  });

  it("names every missing field on an empty form", () => {
    const errors = verificationErrors(EMPTY_VERIFICATION, null, TODAY);
    expect(Object.keys(errors).sort()).toEqual(
      ["document", "director_name", "legal_address", "legal_name", "phone", "registered_on", "stir"].sort(),
    );
  });

  it.each([
    ["stir", "12345678"],
    ["stir", "30512345A"],
    ["registered_on", "2999-01-01"],
    ["registered_on", "1980-05-01"],
    ["phone", "call me"],
    ["website", "acme.uz"],
  ])("refuses %s = %s", (field, value) => {
    expect(verificationErrors({ ...VALID, [field]: value }, pdf(), TODAY)).toHaveProperty(field);
  });

  it("allows an empty website", () => {
    expect(verificationErrors({ ...VALID, website: "" }, pdf(), TODAY)).toEqual({});
  });

  it("checks the file size and type", () => {
    expect(verificationErrors(VALID, pdf(0), TODAY)).toHaveProperty("document");
    expect(verificationErrors(VALID, pdf(5 * 1024 * 1024 + 1), TODAY)).toHaveProperty("document");
    const exe = new File([new Uint8Array(10)], "x.exe", { type: "application/x-msdownload" });
    expect(verificationErrors(VALID, exe, TODAY)).toHaveProperty("document");
  });
});

describe("formatFileSize", () => {
  it("uses KB and MB", () => {
    expect(formatFileSize(180 * 1024)).toBe("180 KB");
    expect(formatFileSize(2.4 * 1024 * 1024)).toBe("2,4 MB");
    expect(formatFileSize(10)).toBe("1 KB");
  });
});
