import type { ReactNode } from "react";

/**
 * A box with a drag handle in its bottom-right corner, for the responsive
 * stories. It never scrolls (overflow hidden, border-box), so no scrollbar can
 * cover the handle when the box is dragged down to its minimum size.
 */
export function ResizableBox({
  width,
  height,
  minWidth,
  minHeight,
  centered = false,
  children,
}: {
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  /**
   * Start centred in the parent. The left edge then stays put, so dragging the
   * handle grows the box to the right and the handle follows the pointer.
   */
  centered?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: "relative",
        boxSizing: "border-box",
        width,
        height,
        minWidth,
        minHeight,
        marginLeft: centered ? `max(0px, calc(50% - ${width / 2}px))` : undefined,
        resize: "both",
        overflow: "hidden",
        border: "1px dashed #9e9fa2",
      }}
    >
      {children}
    </div>
  );
}
