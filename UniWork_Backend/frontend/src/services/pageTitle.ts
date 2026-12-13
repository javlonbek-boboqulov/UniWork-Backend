export const SITE_NAME = "UniWork";

/** "Sahifa nomi — UniWork"; with no name, just the site name. */
export function pageTitle(name?: string | null): string {
  const clean = name?.trim();
  return clean ? `${clean} — ${SITE_NAME}` : SITE_NAME;
}

// The first match wins, so the more specific paths come first.
const ROUTE_NAMES: Array<[RegExp, string]> = [
  [/^\/$/, "Talabalar uchun real topshiriqlar"],
  [/^\/login\/?$/, "Tizimga kirish"],
  [/^\/register\/?$/, "Ro'yxatdan o'tish"],
  [/^\/dashboard\/?$/, "Bosh sahifa"],
  [/^\/tasks\/?$/, "Topshiriqlar"],
  [/^\/tasks\/[^/]+\/?$/, "Topshiriq"],
  [/^\/applications\/?$/, "Arizalarim"],
  [/^\/earnings\/?$/, "Daromad daftari"],
  [/^\/company\/dashboard\/?$/, "Topshiriqlarim"],
  [/^\/company\/verification\/?$/, "Kompaniyani tasdiqlash"],
  [/^\/company\/tasks\/new\/?$/, "Yangi topshiriq"],
  [/^\/company\/tasks\/[^/]+\/edit\/?$/, "Topshiriqni tahrirlash"],
  [/^\/company\/tasks\/[^/]+\/applications\/?$/, "Arizalar"],
  [/^\/admin\/dashboard\/?$/, "Boshqaruv paneli"],
  [/^\/profile\/?$/, "Profil"],
  [/^\/settings\/?$/, "Sozlamalar"],
];

/** The tab title for a route, before the page knows anything more specific. */
export function routeTitle(pathname: string): string {
  const hit = ROUTE_NAMES.find(([pattern]) => pattern.test(pathname));
  return pageTitle(hit?.[1]);
}
