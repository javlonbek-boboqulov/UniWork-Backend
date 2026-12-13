/**
 * After a state change that replaces the control the user just pressed
 * (the application panel giving way to the stamp), focus would fall to
 * <body> and the new state could sit outside the viewport. revealAndFocus
 * moves focus to the element that now holds the result and scrolls it into
 * view: smoothly, or instantly for users who asked for reduced motion.
 */
export function scrollBehavior(): ScrollBehavior {
  const reduce = typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return reduce ? "auto" : "smooth";
}

export function revealAndFocus(element: HTMLElement | null): void {
  if (!element) return;
  // Focus first without scrolling, then scroll once with the right behaviour.
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
}
