import { describe, expect, it } from "vitest";

import { resultsCountText, withdrawConfirmText } from "./tasks";

describe("withdrawConfirmText", () => {
  it("names the task and says the application cannot be sent again", () => {
    const text = withdrawConfirmText("API testlari");
    expect(text).toContain('"API testlari" uchun arizangizni qaytarib olasizmi?');
    expect(text).toContain("Qaytarib olingan arizani qayta yuborib bo'lmaydi");
    expect(text).toContain("bu topshiriqqa boshqa ariza bera olmaysiz");
  });
});

describe("resultsCountText", () => {
  it("counts the shown tasks", () => {
    expect(resultsCountText(3, false)).toBe("3 ta topshiriq");
    expect(resultsCountText(0, false)).toBe("0 ta topshiriq");
  });

  it("says matching tasks in the matching view", () => {
    expect(resultsCountText(2, true)).toBe("2 ta mos topshiriq");
  });
});
