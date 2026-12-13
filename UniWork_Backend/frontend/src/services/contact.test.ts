import { describe, expect, it } from "vitest";

import { contactCopy, mailtoHref } from "./contact";

describe("mailtoHref", () => {
  it("names the task in the subject", () => {
    expect(mailtoHref("hr@acme.uz", "API testlari")).toBe(
      "mailto:hr@acme.uz?subject=UniWork%3A%20API%20testlari",
    );
  });

  it("encodes characters that would break the link", () => {
    expect(mailtoHref("a@b.uz", "Ma'lumotlar & SQL?")).toBe(
      "mailto:a@b.uz?subject=UniWork%3A%20Ma'lumotlar%20%26%20SQL%3F",
    );
  });

  it("leaves the subject out without a title", () => {
    expect(mailtoHref("a@b.uz")).toBe("mailto:a@b.uz");
    expect(mailtoHref("a@b.uz", "   ")).toBe("mailto:a@b.uz");
  });
});

describe("contactCopy", () => {
  it("speaks to each side about the other", () => {
    expect(contactCopy("student").label).toBe("Kompaniya bilan bog'lanish");
    expect(contactCopy("company").label).toBe("Talaba bilan bog'lanish");
  });

  it("mentions agreeing on payment on both sides", () => {
    expect(contactCopy("student").hint).toContain("to'lov");
    expect(contactCopy("company").hint).toContain("to'lov");
  });
});
