import { useEffect, useState } from "react";

// The app's screen breakpoints (Tailwind's, plus 3xl). The chart sizes its text
// from the screen width, as the Velo summary page does.
const BREAKPOINTS = [
  ["3xl", 1920],
  ["2xl", 1536],
  ["xl", 1280],
  ["lg", 1024],
  ["md", 768],
  ["sm", 640],
  ["xs", 0],
] as const;

export type Breakpoint = (typeof BREAKPOINTS)[number][0];
const ORDER: Breakpoint[] = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"];

const current = (): Breakpoint => {
  const width = typeof window === "undefined" ? 0 : window.innerWidth;
  return (BREAKPOINTS.find(([, min]) => width >= min) ?? BREAKPOINTS[BREAKPOINTS.length - 1])[0];
};

/** The current screen breakpoint, and whether the screen is at least a given one. */
export function useBreakpoint() {
  const [breakpoint, setBreakpoint] = useState<Breakpoint>(current);
  useEffect(() => {
    const onResize = () => setBreakpoint(current());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const isAtLeast = (min: Breakpoint) => ORDER.indexOf(breakpoint) >= ORDER.indexOf(min);
  return { breakpoint, isAtLeast };
}
