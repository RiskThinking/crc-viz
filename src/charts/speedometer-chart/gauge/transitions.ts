import * as ease from "d3-ease";

export const TRANSITION_NAMES = [
  "easeLinear",
  "easeQuadIn", "easeQuadOut", "easeQuadInOut",
  "easeCubicIn", "easeCubicOut", "easeCubicInOut",
  "easePolyIn", "easePolyOut", "easePolyInOut",
  "easeSinIn", "easeSinOut", "easeSinInOut",
  "easeExpIn", "easeExpOut", "easeExpInOut",
  "easeCircleIn", "easeCircleOut", "easeCircleInOut",
  "easeBounceIn", "easeBounceOut", "easeBounceInOut",
  "easeBackIn", "easeBackOut", "easeBackInOut",
  "easeElasticIn", "easeElasticOut", "easeElasticInOut", "easeElastic",
] as const;

export type NeedleTransition = (typeof TRANSITION_NAMES)[number];

/** A d3 easing function by name. An unknown name falls back to `easeQuadInOut`, with a warning. */
export function getNeedleTransition(name: string): (t: number) => number {
  if ((TRANSITION_NAMES as readonly string[]).includes(name)) {
    return ease[name as NeedleTransition];
  }
  console.warn(`Invalid needle transition '${name}'. Using 'easeQuadInOut'.`);
  return ease.easeQuadInOut;
}
