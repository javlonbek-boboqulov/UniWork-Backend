import { describe, expect, it } from "vitest";
import { pageTitle, routeTitle, SITE_NAME } from "./pageTitle";

describe("pageTitle", () => {
  it("puts the page name before the site name", () => {
    expect(pageTitle("Arizalarim")).toBe("Arizalarim — UniWork");
  });

  it("falls back to the site name when there is no name", () => {
    expect(pageTitle()).toBe(SITE_NAME);
    expect(pageTitle(null)).toBe(SITE_NAME);
    expect(pageTitle("   ")).toBe(SITE_NAME);
  });

  it("trims the name", () => {
    expect(pageTitle("  Profil ")).toBe("Profil — UniWork");
  });
});

describe("routeTitle", () => {
  it.each([
    ["/", "Talabalar uchun real topshiriqlar — UniWork"],
    ["/login", "Tizimga kirish — UniWork"],
    ["/register", "Ro'yxatdan o'tish — UniWork"],
    ["/dashboard", "Bosh sahifa — UniWork"],
    ["/tasks", "Topshiriqlar — UniWork"],
    ["/tasks/12", "Topshiriq — UniWork"],
    ["/applications", "Arizalarim — UniWork"],
    ["/earnings", "Daromad daftari — UniWork"],
    ["/company/dashboard", "Topshiriqlarim — UniWork"],
    ["/company/tasks/new", "Yangi topshiriq — UniWork"],
    ["/company/tasks/7/edit", "Topshiriqni tahrirlash — UniWork"],
    ["/company/tasks/7/applications", "Arizalar — UniWork"],
    ["/admin/dashboard", "Boshqaruv paneli — UniWork"],
    ["/profile", "Profil — UniWork"],
    ["/settings", "Sozlamalar — UniWork"],
  ])("%s → %s", (path, title) => {
    expect(routeTitle(path)).toBe(title);
  });

  it("does not take /company/tasks/new for a task id", () => {
    expect(routeTitle("/company/tasks/new")).not.toContain("tahrirlash");
  });

  it("uses the site name for an unknown path", () => {
    expect(routeTitle("/nowhere")).toBe(SITE_NAME);
  });
});
