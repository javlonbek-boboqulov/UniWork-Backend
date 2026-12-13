import { describe, expect, it } from "vitest";

import { withdrawConfirmText } from "./tasks";

describe("withdrawConfirmText", () => {
  it("names the task and says the application cannot be sent again", () => {
    const text = withdrawConfirmText("API testlari");
    expect(text).toContain('"API testlari" uchun arizangizni qaytarib olasizmi?');
    expect(text).toContain("Qaytarib olingan arizani qayta yuborib bo'lmaydi");
    expect(text).toContain("bu topshiriqqa boshqa ariza bera olmaysiz");
  });
});
