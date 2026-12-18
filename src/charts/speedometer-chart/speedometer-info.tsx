import { type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FONT_FAMILY } from "../shared";
import { type Breakpoint, useBreakpoint } from "./use-breakpoint";

export type TitleHover = "focus" | "benchmark" | null;

const TEAL = "#0095B2";
// The default needle colours of the chart; the text keeps its own, darker teal with them.
const DEFAULT_NEEDLE = { focus: "#000", benchmark: "#00ABCD" };
const MUTED = "#595A5A";

/**
 * Side padding that puts each info block under the middle of its end of the arch. The blocks are
 * a quarter of the chart wide; the arch's ends sit a little further in as the chart gets wider,
 * and by a fixed 20px of ring inset.
 */
export function infoPadding(chartWidth: number): number {
  return Math.round(0.0136 * chartWidth + 18.6);
}

/** The hover panel's size at full scale, and how much it scales down on narrow charts. */
export const PANEL_SIZE = { width: 172, height: 145 } as const;

/** How much larger the text under the gauge and the panels get on the widest charts. */
export const textScale = (isAtLeast: (min: Breakpoint) => boolean) =>
  isAtLeast("3xl") ? 1.5 : isAtLeast("2xl") ? 1.3 : isAtLeast("xl") ? 1.15 : 1;

export const panelScale = (isAtLeast: (min: Breakpoint) => boolean) =>
  isAtLeast("md") ? textScale(isAtLeast) : isAtLeast("sm") ? 0.85 : 0.72;

/** Text sizes by the chart's width: [xs, sm, md and up]; the md size grows on the widest charts. */
function pick(isAtLeast: (min: Breakpoint) => boolean, xs: number, sm: number, md: number): number {
  return isAtLeast("md") ? md * textScale(isAtLeast) : isAtLeast("sm") ? sm : xs;
}

export function MiddleContent({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  const { isAtLeast } = useBreakpoint();
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        color: MUTED,
        fontWeight: 700,
        lineHeight: 1.2,
        fontSize: pick(isAtLeast, 12, 16, 17.5),
        letterSpacing: pick(isAtLeast, 0.12, 0.16, 0.175),
        maxWidth: isAtLeast("sm") ? undefined : 70,
        paddingBottom: (isAtLeast("sm") ? 20 : 10) * textScale(isAtLeast),
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export type EntityInfoProps = {
  width: number;
  /** Pill above the name, e.g. "Focus". Replaced by `middleContent` when there is no benchmark. */
  label: string;
  /** The entity's name. */
  description: string;
  /** The score as text, e.g. "42%", or "No Data". */
  valueText: string | number;
  /** Shown instead of `label`'s pill; used on the focus side when there is no benchmark. */
  middleContent?: ReactNode;
  isBenchmark?: boolean;
  /** The needle's colour, for the pill outline when hovered, and for the text when it is not the default. */
  needleColor?: string;
  /** Panel that opens on hover or click, under the entity's name. Nothing opens when empty. */
  popover?: ReactNode;
  /** True when the value is text ("No Data"): there is nothing to point at or open. */
  isNoData: boolean;
  /** Show the pill, the name and the score. Each default true. */
  showPill?: boolean;
  showTitle?: boolean;
  showValue?: boolean;
  setTitleHover: (hover: TitleHover) => void;
  /** This entity is the one being hovered: its pill outline takes the needle's colour. */
  active?: boolean;
  /** The other entity is being hovered: this one fades, as its needle does. */
  dimmed?: boolean;
  style?: CSSProperties;
};

export function EntityInfo({
  width,
  label,
  description,
  valueText,
  middleContent,
  isBenchmark = false,
  needleColor,
  popover,
  isNoData,
  showPill = true,
  showTitle = true,
  showValue = true,
  setTitleHover,
  active = false,
  dimmed = false,
  style,
}: EntityInfoProps) {
  const { isAtLeast } = useBreakpoint();
  // Three things keep the panel showing: the pointer over the block, keyboard focus inside it, and
  // a click that pinned it open. Each ends on its own events, so the pointer leaving never hides a
  // panel the keyboard still holds, and the reverse. The refs mirror the state for the timers.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const setHover = (value: boolean) => {
    hoveredRef.current = value;
    setHovered(value);
  };
  const setFocus = (value: boolean) => {
    focusedRef.current = value;
    setFocused(value);
  };
  const [buttonHeight, setButtonHeight] = useState(0);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  // Sideways shift, in px, that keeps the panel inside the chart.
  const [panelShift, setPanelShift] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  // Set while Escape hands the focus back to the button, which must not reopen the panel.
  const restoringFocus = useRef(false);
  // Whether the panel was already showing when the pointer went down (for a mouse, whether it was
  // pinned open), before the focus and mouse events that follow a tap or click open it. A click
  // closes a panel that was showing and opens one that was not; judged at click time it would
  // always see the panel the tap itself opened.
  const shownAtPointerDown = useRef<boolean | null>(null);
  // A press on the name or its panel is under way. The panel covers the name, so pressing it moves
  // focus off the name (a blur) before the click; that blur is part of the press, not the focus
  // leaving the block, and the click decides what the panel does.
  const pressing = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasMiddle = middleContent !== undefined && middleContent !== null;
  const interactive = !isNoData;

  useEffect(() => {
    const node = buttonRef.current;
    if (!node) return;
    setButtonHeight(node.offsetHeight);
    const observer = new ResizeObserver(() => setButtonHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => void (timeout.current && clearTimeout(timeout.current)), []);
  // A click opens the panel (for touch); a click outside it or Escape closes it again.
  useEffect(() => {
    if (!open && !hovered && !focused) return;
    const close = () => {
      setOpen(false);
      setHover(false);
      setFocus(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        // Focus can be inside the panel, which is about to hide.
        if (rootRef.current?.contains(document.activeElement)) {
          restoringFocus.current = true;
          buttonRef.current?.focus();
          restoringFocus.current = false;
        }
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, hovered, focused]);

  // The pointer enters or leaves the block.
  const enter = () => {
    if (timeout.current) clearTimeout(timeout.current);
    if (interactive) {
      setHover(true);
      setTitleHover(isBenchmark ? "benchmark" : "focus");
    }
  };
  const leave = () => {
    if (timeout.current) clearTimeout(timeout.current);
    // The needle focus is cleared at once, unless the keyboard still holds the block; the chart
    // holds it for a moment, so moving from one entity to the other never passes through "nothing
    // focused".
    if (!focusedRef.current) setTitleHover(null);
    timeout.current = setTimeout(() => {
      setHover(false);
      setOpen(false);
    }, 500);
  };
  // Keyboard focus enters or leaves the block. Focus a mouse click or a tap gives the name is not
  // this: the pointer events already handle those, and the panel must not outlive the pointer.
  const focusIn = (target: EventTarget) => {
    if (restoringFocus.current || !interactive) return;
    try {
      if (!(target as Element).matches(":focus-visible")) return;
    } catch {
      // A browser without :focus-visible: any focus counts.
    }
    if (timeout.current) clearTimeout(timeout.current);
    setFocus(true);
    setTitleHover(isBenchmark ? "benchmark" : "focus");
  };
  const focusOut = () => {
    if (timeout.current) clearTimeout(timeout.current);
    setFocus(false);
    if (hoveredRef.current) return; // the pointer still holds it
    setTitleHover(null);
    timeout.current = setTimeout(() => setOpen(false), 500);
  };

  const showPanel = Boolean(popover) && (open || hovered || focused) && interactive;
  // The open panel sits over the name, so a second tap or click lands on the panel, not the button:
  // both run the same handlers. Links and controls inside the panel keep their own behaviour.
  const ownsPress = (target: EventTarget) => {
    // The name button's own children (pill, name, score) are the name; any other control is not.
    const control = (target as Element).closest?.("a, button, input, select, textarea, summary, [role='link'], [role='button']");
    return !control || control === buttonRef.current;
  };
  const pressed = (event: ReactPointerEvent<HTMLElement>) => {
    shownAtPointerDown.current = null;
    if (!ownsPress(event.target)) return;
    pressing.current = true;
    const release = () => {
      pressing.current = false;
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
    };
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    // A mouse hovers the name, which shows the panel, before it clicks: only a panel the
    // earlier click pinned open is one to close. Touch and pen have no hover to go by.
    shownAtPointerDown.current = event.pointerType === "mouse" ? open : showPanel;
  };
  const toggle = (event: ReactMouseEvent<HTMLElement>) => {
    if (!interactive || !popover || !ownsPress(event.target)) return;
    // Enter or Space on the name sends a click with no pointer (`detail` 0): the panel is judged as
    // it is now. A press that never became a click leaves its snapshot behind, but only a pointer
    // click, which always has its own press first, reads it. No timer clears it: a touch click can
    // come well after the pointer is released.
    const wasShown = event.detail > 0 ? (shownAtPointerDown.current ?? showPanel) : showPanel;
    shownAtPointerDown.current = null;
    if (wasShown) {
      // Focus and hover would keep it open, so both are cleared.
      setOpen(false);
      setHover(false);
      setFocus(false);
      setTitleHover(null);
    } else {
      // Pinning it open also cancels a leave a blur scheduled on the way here.
      if (timeout.current) clearTimeout(timeout.current);
      setOpen(true);
    }
  };

  const scale = panelScale(isAtLeast);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const root = panel?.closest("[data-speedometer-root]");
    if (!showPanel || !panel || !root) return;
    // Keeps the panel inside the chart sideways. The panel sits centred on the block it hangs
    // from, so its unshifted place comes from that block, not from the panel itself, which is
    // moving while its own transition runs.
    const clamp = () => {
      const anchor = panel.offsetParent?.getBoundingClientRect();
      if (!anchor) return;
      const bounds = root.getBoundingClientRect();
      const half = (PANEL_SIZE.width * scale) / 2;
      const left = anchor.left + anchor.width / 2 - half;
      const right = anchor.left + anchor.width / 2 + half;
      setPanelShift(Math.max(bounds.left - left, Math.min(0, bounds.right - right)));
    };
    clamp();
    // Resizing the chart while the panel is open moves the block it hangs from.
    const observer = new ResizeObserver(clamp);
    observer.observe(root);
    return () => observer.disconnect();
  }, [showPanel, scale, buttonHeight]);
  const fade: CSSProperties = { opacity: showPanel ? 0 : 1, transition: "opacity 300ms" };
  const needle = needleColor ?? DEFAULT_NEEDLE[isBenchmark ? "benchmark" : "focus"];
  const accent =
    needle !== DEFAULT_NEEDLE[isBenchmark ? "benchmark" : "focus"] ? needle : isBenchmark ? TEAL : "#000";
  const textSize = pick(isAtLeast, 14, 16, 17.5);
  const panelTitleSize = pick(isAtLeast, 12, 15, 16.5);

  return (
    <div
      style={{
        width,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        fontFamily: FONT_FAMILY,
        // "No Data" has no needle, so there is nothing for it to follow.
        opacity: dimmed && interactive ? 0.6 : 1,
        transition: "opacity 200ms",
        ...style,
      }}
    >
      <div
        ref={rootRef}
        style={{ position: "relative", height: "100%", width: "100%" }}
        onMouseEnter={enter}
        onMouseLeave={leave}
        // Keyboard focus does what hovering does: it brings the needle forward and shows the
        // panel, whose links are then the next tab stops. Focus leaving the block hides it.
        onFocus={(event) => focusIn(event.target)}
        onBlur={(event) => {
          if (pressing.current) return;
          if (!rootRef.current?.contains(event.relatedTarget as Node | null)) focusOut();
        }}
        role="presentation"
      >
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={popover && interactive ? showPanel : undefined}
          aria-haspopup={popover && interactive ? "true" : undefined}
          // With no panel the block is only text, so there is nothing to act on.
          tabIndex={popover && interactive ? 0 : -1}
          onPointerDown={pressed}
          onClick={toggle}
          style={{
            all: "unset",
            boxSizing: "border-box",
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "center",
            cursor: interactive && popover ? "pointer" : "default",
          }}
        >
          {hasMiddle ? (
            <MiddleContent style={fade}>{middleContent}</MiddleContent>
          ) : showPill && label ? (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 10 * textScale(isAtLeast),
                textAlign: "center",
                width: Math.min((isAtLeast("sm") ? 172 : 100) * textScale(isAtLeast), width),
                marginBottom: 10 * textScale(isAtLeast),
                padding: width < 150 ? "4px 8px" : `${4 * textScale(isAtLeast)}px ${24 * textScale(isAtLeast)}px`,
                whiteSpace: "nowrap",
                borderRadius: 15,
                boxSizing: "border-box",
                fontWeight: 500,
                lineHeight: 1.2,
                fontSize: panelTitleSize,
                letterSpacing: pick(isAtLeast, 0.12, 0.15, 0.165),
                color: accent,
                outline: `1px solid ${active ? needle : isBenchmark ? "#CFE3E9" : "#E5E7EB"}`,
                // hidden under a hover panel, which can be narrower than the pill
                opacity: fade.opacity,
                transition: "outline-color 200ms, opacity 300ms",
              }}
            >
              {label}
            </div>
          ) : null}
          {showTitle && (
          <div
            style={{
              ...fade,
              overflow: "hidden",
              margin: "auto 0",
              alignSelf: "stretch",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              color: "#000",
              textAlign: "center",
              textOverflow: "ellipsis",
              overflowWrap: "anywhere",
              fontWeight: 600,
              lineHeight: isAtLeast("sm") ? 1.2 : 1.1,
              fontSize: textSize,
              letterSpacing: pick(isAtLeast, 0.14, 0.16, 0.175),
            }}
          >
            {description}
          </div>
          )}
          {showValue && (
          <div
            style={{
              ...fade,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              marginTop: "auto",
              maxWidth: "100%",
              color: "#000",
              textAlign: "center",
              fontWeight: 300,
              lineHeight: 1.2,
              textOverflow: "ellipsis",
              letterSpacing: pick(isAtLeast, 0.3, 0.42, 0.44),
              fontSize: isNoData ? pick(isAtLeast, 26, 37, 37) : pick(isAtLeast, 26, 42, 44),
            }}
          >
            {valueText}
          </div>
          )}
        </button>

        {popover ? (
          <div
            ref={panelRef}
            role="group"
            aria-label={description || label || "Details"}
            onPointerDown={pressed}
            onClick={toggle}
            // Shown over the entity's block, which fades out underneath. It scales down with the
            // chart, and is moved sideways when it would stick out of it.
            style={{
              position: "absolute",
              left: "50%",
              marginTop: -buttonHeight,
              width: PANEL_SIZE.width * scale,
              height: PANEL_SIZE.height * scale,
              boxSizing: "border-box",
              borderRadius: 14 * scale,
              background: "#fff",
              boxShadow: "0 1px 12px rgba(0,0,0,0.35)",
              transition: "opacity 300ms ease-out, transform 300ms ease-out",
              transform: `translate(calc(-50% + ${panelShift}px), ${showPanel ? 0 : 10}px)`,
              opacity: showPanel ? 1 : 0,
              visibility: showPanel ? "visible" : "hidden",
              pointerEvents: showPanel ? "auto" : "none",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: PANEL_SIZE.width,
                height: PANEL_SIZE.height,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                boxSizing: "border-box",
                padding: "3px 12px 12px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: 44,
                  marginBottom: 8,
                  paddingTop: 4,
                  boxSizing: "border-box",
                  overflow: "hidden",
                  textAlign: "center",
                  textOverflow: "ellipsis",
                  overflowWrap: "anywhere",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  fontWeight: 600,
                  lineHeight: 1.2,
                  fontSize: 16.5,
                  letterSpacing: 0.165,
                  color: accent,
                }}
              >
                {description}
              </div>
              {popover}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
