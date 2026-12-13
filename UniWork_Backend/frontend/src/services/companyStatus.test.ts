import { describe, expect, it } from "vitest";

import { COMPANY_PENDING_MESSAGE, COMPANY_REJECTED_MESSAGE, companyPostingBlock } from "./companyStatus";

describe("companyPostingBlock", () => {
  it("lets an approved company post", () => {
    expect(companyPostingBlock({ role: "company", company_status: "approved" })).toBeNull();
  });

  it("blocks a company waiting for approval, with the reason", () => {
    expect(companyPostingBlock({ role: "company", company_status: "pending" })).toMatchObject({
      status: "pending",
      message: COMPANY_PENDING_MESSAGE,
    });
  });

  it("treats a company without a status as waiting, like the backend", () => {
    expect(companyPostingBlock({ role: "company" })?.status).toBe("pending");
    expect(companyPostingBlock({ role: "company", company_status: null })?.status).toBe("pending");
  });

  it("gives a rejected company its own message", () => {
    expect(companyPostingBlock({ role: "company", company_status: "rejected" })).toMatchObject({
      status: "rejected",
      message: COMPANY_REJECTED_MESSAGE,
    });
  });

  it("never blocks students or admins", () => {
    expect(companyPostingBlock({ role: "student", company_status: null })).toBeNull();
    expect(companyPostingBlock({ role: "admin" })).toBeNull();
  });
});
