/** How many series or slice names a default description lists before it says "and N more". */
const MAX_NAMES = 5;

type ChartDescription = {
  /** What the chart is, e.g. "Bar chart". */
  kind: string;
  /** What it plots, e.g. the value axis title. Left out when there is none. */
  subject?: string;
  /** What it is plotted against, e.g. the category axis title. Left out when there is none. */
  by?: string;
  /** Names of what is drawn: series, ridges or slices. */
  items: readonly string[];
  /** One item's name and its plural. Default "series" for both. */
  noun?: readonly [singular: string, plural: string];
  /** Extra sentence, e.g. "12 categories". */
  detail?: string;
};

/**
 * The text a screen reader reads for a chart when the app gives no `ariaLabel`:
 * the kind of chart, what it plots, and the names of what is drawn.
 */
export function describeChart({ kind, subject, by, items, noun = ["series", "series"], detail }: ChartDescription): string {
  const head = `${kind}${subject ? ` of ${subject}` : ""}${by ? ` by ${by}` : ""}.`;
  const names = items.filter(Boolean);
  const parts = [head];
  if (names.length === 0) {
    parts.push("No data.");
  } else {
    const shown = names.slice(0, MAX_NAMES).join(", ");
    const more = names.length > MAX_NAMES ? ` and ${names.length - MAX_NAMES} more` : "";
    parts.push(`${names.length} ${names.length === 1 ? noun[0] : noun[1]}: ${shown}${more}.`);
  }
  if (detail) parts.push(`${detail}.`);
  return parts.join(" ");
}

/** Marks a chart's wrapper as one image with a text alternative. */
export const chartAriaProps = (label: string) => ({ role: "img" as const, "aria-label": label });
