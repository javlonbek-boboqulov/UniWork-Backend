/**
 * After the route (pathname) changes, move focus to the new page's <h1> so a
 * screen reader announces where the user landed and Tab starts from the top
 * of the page, not from the link that was pressed.
 *
 * The heading can arrive late (a lazily loaded page, a task that is still
 * loading), so this waits for it for a while. If focus moves somewhere else
 * in the meantime (the user tabbed on, or a page placed focus on purpose,
 * like the PR #8 stamp), it stays there. If no heading arrives, <main> gets
 * focus instead. Returns a function that stops waiting.
 */
const WAIT_MS = 2500;

function focusQuietly(element: HTMLElement) {
  if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

export function focusPageHeading(): () => void {
  const startedOn = document.activeElement;
  // Focus is still where the navigation left it (or nowhere).
  const untouched = () => {
    const now = document.activeElement;
    return now === startedOn || now === document.body || now === null || !startedOn?.isConnected;
  };

  let done = false;
  let observer: MutationObserver | null = null;
  let timer = 0;
  const stop = () => {
    done = true;
    observer?.disconnect();
    window.clearTimeout(timer);
  };

  const tryHeading = () => {
    if (done) return;
    const heading = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("h1");
    if (!heading) return;
    stop();
    if (untouched()) focusQuietly(heading);
  };

  tryHeading();
  if (!done) {
    observer = new MutationObserver(tryHeading);
    observer.observe(document.body, { childList: true, subtree: true });
    timer = window.setTimeout(() => {
      if (done) return;
      stop();
      const main = document.getElementById("main");
      if (main && untouched()) focusQuietly(main);
    }, WAIT_MS);
  }
  return stop;
}
