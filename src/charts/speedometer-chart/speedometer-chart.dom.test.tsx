// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { stubLayout } from "../../test/dom";
import { SpeedometerChart } from "./speedometer-chart";

beforeEach(() => stubLayout());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const focus = { label: "Focus", description: "Acme", value: 62 };
const panel = <div>Details</div>;
const entity = () => screen.getByRole("button", { name: /Acme/ });

describe("the text alternative", () => {
  test("the gauge names each entity and its score by default", () => {
    const { container } = render(<SpeedometerChart focus={focus} benchmark={{ label: "Benchmark", description: "Peers", value: 48 }} />);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("Speedometer. Focus Acme: 62%. Benchmark Peers: 48%.");
  });

  test("ariaLabel replaces it, and a new score updates it without a redraw", () => {
    const { container, rerender } = render(<SpeedometerChart focus={focus} ariaLabel="Risk gauge" />);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("Risk gauge");
    rerender(<SpeedometerChart focus={focus} />);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("Speedometer. Focus Acme: 62%.");
    rerender(<SpeedometerChart focus={{ ...focus, value: 30 }} />);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("Speedometer. Focus Acme: 30%.");
  });

  test("a new score keeps the same svg, so the needle moves instead of sweeping up from zero", () => {
    const { container, rerender } = render(<SpeedometerChart focus={focus} />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    rerender(<SpeedometerChart focus={{ ...focus, value: 30 }} />);
    expect(container.querySelector("svg")).toBe(svg);
    expect(svg?.getAttribute("aria-label")).toBe("Speedometer. Focus Acme: 30%.");
  });

  test("the gauge is an image, unless a needle is a link", () => {
    const { container, rerender } = render(<SpeedometerChart focus={focus} />);
    expect(container.querySelector("svg")?.getAttribute("role")).toBe("img");
    rerender(<SpeedometerChart focus={{ ...focus, needleHref: "/focus" }} />);
    expect(container.querySelector("svg")?.getAttribute("role")).toBe("group");
    const link = container.querySelector('a[data-needle="needle"]');
    expect(link?.getAttribute("href")).toBe("/focus");
    expect(link?.getAttribute("aria-label")).toBe("Focus needle: Acme");
  });
});

describe("the panel under an entity's name", () => {
  // The panel is hidden (visibility) while closed, so it is found by its attributes, not by role.
  const shown = () => document.querySelector<HTMLElement>('[role="group"][aria-label="Acme"]') as HTMLElement;
  const isShown = () => shown().style.visibility === "visible";

  test("a name with a panel is a tab stop that says whether the panel is open", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    expect(entity().getAttribute("tabindex")).toBe("0");
    expect(entity().getAttribute("aria-expanded")).toBe("false");
    expect(entity().getAttribute("aria-haspopup")).toBe("true");
    expect(isShown()).toBe(false);
  });

  test("keyboard focus opens the panel, and Escape closes it", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    act(() => entity().focus());
    expect(entity().getAttribute("aria-expanded")).toBe("true");
    expect(isShown()).toBe(true);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(entity().getAttribute("aria-expanded")).toBe("false");
    expect(isShown()).toBe(false);
  });

  test("Escape with the focus inside the panel hands it back to the name, without reopening", () => {
    render(
      <SpeedometerChart focus={{ ...focus, popover: <a href="/table">Table</a> }} />,
    );
    act(() => entity().focus());
    const link = screen.getByRole("link", { name: "Table" });
    act(() => link.focus());
    expect(isShown()).toBe(true);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.activeElement).toBe(entity());
    expect(isShown()).toBe(false);
  });

  test("moving focus between the name and the panel keeps it open, and leaving closes it", () => {
    vi.useFakeTimers();
    render(
      <>
        <SpeedometerChart focus={{ ...focus, popover: <a href="/table">Table</a> }} />
        <button type="button">Elsewhere</button>
      </>,
    );
    act(() => entity().focus());
    act(() => screen.getByRole("link", { name: "Table" }).focus());
    act(() => void vi.advanceTimersByTime(1000));
    expect(isShown()).toBe(true);
    act(() => screen.getByRole("button", { name: "Elsewhere" }).focus());
    act(() => void vi.advanceTimersByTime(1000));
    expect(isShown()).toBe(false);
  });

  test("a real tap, which focuses and hovers the name first, opens the panel, and a second tap closes it", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    const tap = () => {
      fireEvent.pointerDown(entity(), { pointerType: "touch" });
      fireEvent.mouseEnter(entity().parentElement as HTMLElement);
      act(() => entity().focus());
      fireEvent.click(entity(), { detail: 1 });
    };
    tap();
    expect(isShown()).toBe(true);
    tap();
    expect(isShown()).toBe(false);
    expect(entity().getAttribute("aria-expanded")).toBe("false");
  });

  test("a mouse click on a name whose panel hover opened pins it open, and a second click closes it", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    const click = () => {
      fireEvent.pointerDown(entity(), { pointerType: "mouse" });
      fireEvent.click(entity(), { detail: 1 });
    };
    fireEvent.mouseEnter(entity().parentElement as HTMLElement);
    expect(isShown()).toBe(true);
    click();
    expect(isShown()).toBe(true);
    expect(entity().getAttribute("aria-expanded")).toBe("true");
    click();
    expect(isShown()).toBe(false);
  });

  test("once the panel covers the name, a second tap on the panel closes it, and its links still work", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: <a href="/table">Table</a> }} />);
    const group = () => screen.getByRole("group");
    fireEvent.pointerDown(entity(), { pointerType: "touch" });
    fireEvent.mouseEnter(entity().parentElement as HTMLElement);
    act(() => entity().focus());
    fireEvent.click(entity(), { detail: 1 });
    expect(isShown()).toBe(true);
    const link = screen.getByRole("link", { name: "Table" });
    fireEvent.pointerDown(link, { pointerType: "touch" });
    fireEvent.click(link);
    expect(isShown()).toBe(true);
    fireEvent.pointerDown(group(), { pointerType: "touch" });
    fireEvent.click(group(), { detail: 1 });
    expect(isShown()).toBe(false);
  });

  test("a press that never becomes a click does not decide the next keyboard activation", () => {
    vi.useFakeTimers();
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    fireEvent.pointerDown(entity(), { pointerType: "touch" }); // panel not showing yet
    fireEvent.pointerUp(document); // dragged off: no click follows
    act(() => void vi.advanceTimersByTime(10));
    act(() => entity().focus()); // keyboard focus opens the panel
    expect(isShown()).toBe(true);
    fireEvent.click(entity()); // Enter: judged as it is now, so it closes
    expect(isShown()).toBe(false);
  });

  test("a tap on the text inside the name (not the button itself) opens the panel, and a tap on the panel closes it", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    const text = screen.getByText("Acme", { selector: "button div" });
    fireEvent.pointerDown(text, { pointerType: "touch" });
    fireEvent.click(text, { detail: 1 });
    expect(isShown()).toBe(true);
    const group = screen.getByRole("group");
    fireEvent.pointerDown(group, { pointerType: "touch" });
    fireEvent.click(group, { detail: 1 });
    expect(isShown()).toBe(false);
  });

  test("a touch click that arrives well after the pointer is released still sees the panel as it was at the press", () => {
    vi.useFakeTimers();
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    fireEvent.pointerDown(entity(), { pointerType: "touch" });
    fireEvent.pointerUp(entity(), { pointerType: "touch" });
    act(() => void vi.advanceTimersByTime(300)); // Chrome waits to tell a tap from a long press
    fireEvent.mouseEnter(entity().parentElement as HTMLElement);
    act(() => entity().focus());
    fireEvent.click(entity(), { detail: 1 });
    expect(isShown()).toBe(true);
  });

  test("a click on the panel that focus opened pins it, and the blur that the press causes does not close it later", () => {
    vi.useFakeTimers();
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    act(() => entity().focus());
    expect(isShown()).toBe(true);
    const group = screen.getByRole("group");
    fireEvent.pointerDown(group, { pointerType: "mouse" });
    act(() => entity().blur()); // pressing the non-focusable panel moves focus off the name
    fireEvent.pointerUp(group, { pointerType: "mouse" });
    fireEvent.click(group, { detail: 1 });
    act(() => void vi.advanceTimersByTime(1000));
    expect(isShown()).toBe(true);
    expect(entity().getAttribute("aria-expanded")).toBe("true");
  });

  test("the pointer passing over and leaving does not hide a panel that keyboard focus holds", () => {
    vi.useFakeTimers();
    render(<SpeedometerChart focus={{ ...focus, popover: <a href="/table">Table</a> }} />);
    act(() => entity().focus());
    expect(isShown()).toBe(true);
    const root = entity().parentElement as HTMLElement;
    fireEvent.mouseEnter(root);
    fireEvent.mouseLeave(root);
    act(() => void vi.advanceTimersByTime(1000));
    expect(isShown()).toBe(true);
    act(() => screen.getByRole("link", { name: "Table" }).focus());
    expect(isShown()).toBe(true);
  });

  test("focus leaving does not hide a panel the pointer still holds", () => {
    vi.useFakeTimers();
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    fireEvent.mouseEnter(entity().parentElement as HTMLElement);
    act(() => entity().focus());
    act(() => entity().blur());
    act(() => void vi.advanceTimersByTime(1000));
    expect(isShown()).toBe(true);
  });

  test("focus that a mouse click or tap gives the name (not :focus-visible) does not hold the panel open", () => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
      return selector === ":focus-visible" ? false : matches.call(this, selector);
    });
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    act(() => entity().focus());
    expect(isShown()).toBe(false);
  });

  test("Enter on the focused name closes the panel that focus opened", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    act(() => entity().focus());
    expect(isShown()).toBe(true);
    fireEvent.click(entity()); // a keyboard activation sends a click with no pointer events
    expect(isShown()).toBe(false);
  });

  test("a click opens it, for touch, and a second click closes it", () => {
    render(<SpeedometerChart focus={{ ...focus, popover: panel }} />);
    fireEvent.click(entity());
    expect(entity().getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(entity());
    expect(entity().getAttribute("aria-expanded")).toBe("false");
  });

  test("a name with no panel is not a tab stop and has no popup state", () => {
    render(<SpeedometerChart focus={focus} />);
    expect(entity().getAttribute("tabindex")).toBe("-1");
    expect(entity().hasAttribute("aria-expanded")).toBe(false);
  });

  test("a score that is text ('No Data') has no panel to open", () => {
    render(<SpeedometerChart focus={{ ...focus, value: "No Data", popover: panel }} />);
    expect(entity().getAttribute("tabindex")).toBe("-1");
    act(() => entity().focus());
    expect(isShown()).toBe(false);
  });
});
