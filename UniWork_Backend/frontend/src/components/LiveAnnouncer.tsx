import { ANNOUNCER_ID } from "../services/announce";

/** The empty status region services/announce writes into. Render it once. */
export default function LiveAnnouncer() {
  return <div id={ANNOUNCER_ID} className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" />;
}
