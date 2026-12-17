/**
 * What jsdom lacks and the charts read: a ResizeObserver, and a layout size. Call `stubLayout()` in a
 * `beforeEach` of a test that renders a chart which draws only once it has a width.
 */
import { vi } from "vitest";

export function stubLayout(width = 600, height = 400) {
  class ResizeObserverStub {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      const contentRect = { width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0 } as DOMRectReadOnly;
      this.callback([{ target, contentRect } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  // jsdom has no SVG transform list, which d3 reads when a transition starts. An identity matrix stands in.
  Object.defineProperty(SVGElement.prototype, "transform", {
    configurable: true,
    get: () => ({ baseVal: { consolidate: () => null } }),
  });
  for (const [name, value] of [["clientWidth", width], ["clientHeight", height], ["offsetHeight", 100]] as const) {
    vi.spyOn(HTMLElement.prototype, name, "get").mockReturnValue(value);
  }
}
