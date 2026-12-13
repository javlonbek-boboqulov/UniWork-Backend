/**
 * One polite live region for the whole app. It is rendered empty with the
 * app (components/LiveAnnouncer) so screen readers already watch it; a
 * message is put in afterwards. A region mounted together with its text
 * (as the stamp used to be) is often not read at all.
 */
export const ANNOUNCER_ID = "app-announcer";

// Long enough for screen readers to notice the region was cleared, so the
// same text twice in a row is read twice.
const CLEAR_MS = 60;

let pending = 0;

export function announce(message: string): void {
  if (typeof document === "undefined") return;
  const region = document.getElementById(ANNOUNCER_ID);
  if (!region) return;
  window.clearTimeout(pending);
  region.textContent = "";
  pending = window.setTimeout(() => {
    region.textContent = message;
  }, CLEAR_MS);
}
