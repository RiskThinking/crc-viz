import { type CSSProperties, type ReactElement, useState } from "react";
import { MdOutlineDonutSmall, MdOutlineTableChart } from "react-icons/md";

export type AnalysisView = "table" | "distribution" | "attribution";

export type SpeedometerAnalysis = {
  /** Where each icon links, e.g. the entity's table, distribution and attribution pages. An icon with no link is left out. */
  hrefs: Partial<Record<AnalysisView, string>>;
  /**
   * Called when an icon is clicked. The link is not followed, so a router app can
   * navigate itself. Leave out to follow the link normally.
   */
  onSelect?: (view: AnalysisView) => void;
};

const CAPTION: Record<AnalysisView, string> = {
  table: "Table View",
  distribution: "Distribution View",
  attribution: "Attribution View",
};

type IconProps = { style?: CSSProperties };

// Same drawing as the Velo summary page.
const BarChartIcon = ({ style }: IconProps) => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    stroke="currentColor"
    aria-hidden="true"
    style={style}
  >
    <path
      d="M13.6668 15.75C13.6668 15.1977 13.2191 14.75 12.6668 14.75H10.3335C9.78121 14.75 9.3335 15.1977 9.3335 15.75V25.6666C9.3335 26.2189 9.78121 26.6666 10.3335 26.6666H12.6668C13.2191 26.6666 13.6668 26.2189 13.6668 25.6666V15.75Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M26.6668 20.0833C26.6668 19.531 26.2191 19.0833 25.6668 19.0833H23.3335C22.7812 19.0833 22.3335 19.531 22.3335 20.0833V25.6666C22.3335 26.2189 22.7812 26.6666 23.3335 26.6666H25.6668C26.2191 26.6666 26.6668 26.2189 26.6668 25.6666V20.0833Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M20.1668 10.3333C20.1668 9.78103 19.7191 9.33331 19.1668 9.33331H16.8335C16.2812 9.33331 15.8335 9.78103 15.8335 10.3333V25.6666C15.8335 26.2189 16.2812 26.6666 16.8335 26.6666H19.1668C19.7191 26.6666 20.1668 26.2189 20.1668 25.6666V10.3333Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
  </svg>
);

const ICONS: Record<AnalysisView, (props: IconProps) => ReactElement> = {
  table: ({ style }) => <MdOutlineTableChart style={style} />,
  distribution: BarChartIcon,
  attribution: ({ style }) => <MdOutlineDonutSmall style={style} />,
};

const ORDER: AnalysisView[] = ["table", "distribution", "attribution"];

/**
 * The body of the Velo summary page's hover panel: icons that link to the
 * table, distribution and attribution views, and a caption that names the one
 * under the cursor. Each icon grows and darkens on hover.
 */
export function AnalysisPopover({ hrefs, onSelect }: SpeedometerAnalysis) {
  const [hovered, setHovered] = useState<AnalysisView | null>(null);
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 15,
          marginBottom: 16,
          paddingTop: 6,
        }}
      >
        {ORDER.filter((view) => hrefs[view]).map((view) => {
          const Icon = ICONS[view];
          const on = hovered === view;
          return (
            <a
              key={view}
              href={hrefs[view]}
              aria-label={CAPTION[view]}
              onClick={(event) => {
                if (!onSelect) return;
                event.preventDefault();
                onSelect(view);
              }}
              onMouseEnter={() => setHovered(view)}
              onMouseLeave={() => setHovered(null)}
              style={{
                width: 36,
                height: 36,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                boxSizing: "border-box",
                color: "#000",
                fontSize: 24,
                textDecoration: "none",
                opacity: on ? 1 : 0.65,
                borderBottom: `1.5px solid ${on ? "currentColor" : "transparent"}`,
              }}
            >
              <Icon
                style={{
                  transition: "transform 150ms ease-in-out",
                  transform: on ? "scale(1.5)" : "none",
                }}
              />
            </a>
          );
        })}
      </div>
      <div
        style={{
          color: "#000",
          textAlign: "center",
          fontSize: 12,
          fontStyle: "italic",
          fontWeight: 400,
          lineHeight: 1.2,
          paddingBottom: 6,
        }}
      >
        {hovered ? CAPTION[hovered] : "Choose Analysis"}
      </div>
    </>
  );
}
