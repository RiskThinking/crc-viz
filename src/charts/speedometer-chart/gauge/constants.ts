export const NEEDLE_FOCUS = { needle: "needle", needle2: "needle2" } as const;
export type NeedleFocus = (typeof NEEDLE_FOCUS)[keyof typeof NEEDLE_FOCUS] | null;

export { CLIMATE_RISK_COLOURS } from "../../../shared/colours";
