import { createContext, useContext } from "react";

// Size steps named like the app's screen breakpoints (Tailwind's, plus 3xl), but taken from the
// chart's own width, not the window's: the chart follows the container it is put in.
// Each is the narrowest chart width, in px, that gets the step.
const STEPS = [
  ["3xl", 1100],
  ["2xl", 900],
  ["xl", 700],
  ["lg", 560],
  ["md", 460],
  ["sm", 360],
  ["xs", 0],
] as const;

export type Breakpoint = (typeof STEPS)[number][0];
/** The size steps, smallest first. */
export const ORDER: Breakpoint[] = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"];

/** The size step for a chart this wide. */
export function breakpointForWidth(width: number): Breakpoint {
  return (STEPS.find(([, min]) => width >= min) ?? STEPS[STEPS.length - 1])[0];
}

export const isAtLeastFor =
  (breakpoint: Breakpoint) =>
  (min: Breakpoint): boolean =>
    ORDER.indexOf(breakpoint) >= ORDER.indexOf(min);

/** Set by the chart, from its measured width. */
export const BreakpointContext = createContext<Breakpoint>("xl");

/** The chart's size step, and whether it is at least a given one. */
export function useBreakpoint() {
  const breakpoint = useContext(BreakpointContext);
  return { breakpoint, isAtLeast: isAtLeastFor(breakpoint) };
}
