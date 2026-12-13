import { afterEach, describe, expect, it, vi } from "vitest";

import { revealAndFocus, scrollBehavior } from "./reveal";

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("window", {
    matchMedia: (query: string) => ({ matches: reduce && query.includes("reduce") }),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("scrollBehavior", () => {
  it("scrolls smoothly by default", () => {
    stubReducedMotion(false);
    expect(scrollBehavior()).toBe("smooth");
  });

  it("jumps when the user asked for reduced motion", () => {
    stubReducedMotion(true);
    expect(scrollBehavior()).toBe("auto");
  });
});

describe("revealAndFocus", () => {
  it("focuses without the browser's own scroll, then scrolls to the nearest edge", () => {
    stubReducedMotion(true);
    const calls: string[] = [];
    const element = {
      focus: (options: FocusOptions) => calls.push(`focus preventScroll=${options.preventScroll}`),
      scrollIntoView: (options: ScrollIntoViewOptions) => calls.push(`scroll ${options.block} ${options.behavior}`),
    } as unknown as HTMLElement;

    revealAndFocus(element);

    expect(calls).toEqual(["focus preventScroll=true", "scroll nearest auto"]);
  });

  it("does nothing without an element", () => {
    expect(() => revealAndFocus(null)).not.toThrow();
  });
});
