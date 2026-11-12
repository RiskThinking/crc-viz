import { Checkbox, Radio, RadioGroup } from "@headlessui/react";
import type { CSSProperties, ReactNode } from "react";
import { THEME_COLORS } from "./theme";

export type RadioCheckboxItem<T extends string> = {
  label: string;
  value: T;
  icon?: ReactNode;
  disabled?: boolean;
  /** Native tooltip (e.g. why an option is disabled). */
  title?: string;
  /** Anchor id for `react-tooltip` (pair with a shared `<Tooltip id=… />`). */
  dataTooltipId?: string;
  /** Per-anchor content for the shared tooltip container. */
  dataTooltipContent?: string;
  /** Checked border — defaults to neutrals-dark-gray. */
  checkedBorderColor?: string;
  /** Checked inner fill — solid color. */
  checkedFill?: string;
  checkedHoverBorderColor?: string;
  checkedHoverFill?: string;
};

type RadioCheckboxGroupProps<T extends string> = {
  items: RadioCheckboxItem<T>[];
  selected: Record<T, boolean>;
  onChange: (value: T) => void;
  /** Prefix for control `id`s (must be unique on the page). */
  idPrefix: string;
  labelClassName?: string;
  itemClassName?: string;
  /** Visual box sizing — `title` uses a slightly larger control. */
  boxSize?: "default" | "title";
  className?: string;
  /** Render single-select radios instead of multi-select checkboxes. Defaults to true. */
  useRadioMode?: boolean;
  tone?: "light" | "dark";
};

function getItemColors<T extends string>(
  item: RadioCheckboxItem<T>,
  isHovered: boolean,
  tone: "light" | "dark",
) {
  const defaultBorder =
    tone === "dark" ? THEME_COLORS.white : THEME_COLORS["neutrals-dark-gray"];
  const defaultHoverBorder =
    tone === "dark" ? THEME_COLORS.white : THEME_COLORS.black;
  const checkedBorderColor = isHovered
    ? (item.checkedHoverBorderColor ??
      item.checkedBorderColor ??
      defaultHoverBorder)
    : (item.checkedBorderColor ?? defaultBorder);
  const checkedFill = isHovered
    ? (item.checkedHoverFill ??
      item.checkedFill ??
      item.checkedHoverBorderColor ??
      item.checkedBorderColor ??
      (tone === "dark" ? THEME_COLORS.white : undefined))
    : (item.checkedFill ??
      item.checkedBorderColor ??
      (tone === "dark" ? THEME_COLORS.white : undefined));

  return { checkedBorderColor, checkedFill };
}

function OptionBox<T extends string>({
  item,
  isChecked,
  isHovered,
  boxSize,
  tone,
}: {
  item: RadioCheckboxItem<T>;
  isChecked: boolean;
  isHovered: boolean;
  boxSize: "default" | "title";
  tone: "light" | "dark";
}) {
  const isTitleSize = boxSize === "title";
  const { checkedBorderColor, checkedFill } = getItemColors(
    item,
    isHovered,
    tone,
  );
  const isDark = tone === "dark";

  return (
    <span
      className={`
        relative shrink-0 rounded-[4px] border-2
        transition-[color,box-shadow,border-color,background-color] duration-150 ease-out
        ${isDark ? "bg-transparent shadow-none" : "bg-white shadow-[0px_1px_3px_0px_rgba(0,0,0,0.12)] group-hover:shadow-[0px_2px_4px_0px_rgba(0,0,0,0.18)]"}
        ${isTitleSize ? "size-4" : "size-[14px]"}
        ${item.disabled ? "opacity-60" : ""}
        ${
          isChecked
            ? "border-[color:var(--checkbox-border)]"
            : isDark
              ? item.disabled
                ? "border-neutrals-mid-gray"
                : "border-neutrals-light-gray group-hover:border-white"
              : "border-neutrals-mid-gray group-hover:border-black"
        }
      `}
      style={
        {
          "--checkbox-border": isChecked ? checkedBorderColor : "",
          "--checkbox-fill": isChecked
            ? (checkedFill ?? checkedBorderColor)
            : "",
        } as CSSProperties
      }
    >
      {isChecked ? (
        <span
          className={`
            absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
            bg-[var(--checkbox-fill)] transition-colors duration-150 ease-out
            ${isTitleSize ? "size-[10px] rounded-[2.5px]" : "size-[8px] rounded-[2px]"}
          `}
          aria-hidden
        />
      ) : null}
    </span>
  );
}

/** Gray when unchecked, theme contrast when checked — shared by map overlays. */
function getToneLabelClass(tone: "light" | "dark") {
  return tone === "dark"
    ? "text-neutrals-light-gray data-[checked]:text-white data-[disabled]:text-neutrals-mid-gray/60"
    : "text-neutrals-dark-gray data-[checked]:text-black data-[disabled]:text-neutrals-mid-gray";
}

function OptionLabel<T extends string>({
  item,
  isChecked,
  labelClassName,
  tone,
}: {
  item: RadioCheckboxItem<T>;
  isChecked: boolean;
  labelClassName: string;
  tone: "light" | "dark";
}) {
  return (
    <span
      data-checked={isChecked || undefined}
      data-disabled={item.disabled || undefined}
      className={`${getToneLabelClass(tone)} ${labelClassName} ${item.disabled ? "cursor-not-allowed" : ""}`}
    >
      {item.icon ? <span className="w-4 text-[16px]">{item.icon}</span> : null}
      {item.label}
    </span>
  );
}

const RadioCheckboxGroup = <T extends string>({
  items,
  selected,
  onChange,
  idPrefix,
  labelClassName = "cursor-pointer text-sm/6 font-medium transition-colors duration-150 ease-out",
  itemClassName = "",
  boxSize = "default",
  className = "",
  useRadioMode = true,
  tone = "light",
}: RadioCheckboxGroupProps<T>) => {
  const fieldsetClassName = `m-0 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 border-0 p-0 font-['Noto_Sans',sans-serif] ${className}`;

  if (useRadioMode) {
    const selectedValue =
      items.find((item) => selected[item.value])?.value ?? items[0]?.value;

    return (
      <RadioGroup
        value={selectedValue}
        onChange={onChange}
        className={fieldsetClassName}
        aria-label={idPrefix}
      >
        {items.map((item) => {
          const radio = (
            <Radio
              value={item.value}
              disabled={item.disabled}
              title={item.title}
              className={`group flex min-w-0 items-center gap-2 ${
                item.disabled && item.dataTooltipId ? "pointer-events-none" : ""
              } ${item.disabled ? "cursor-default" : "cursor-pointer"} ${itemClassName}`}
            >
              {({ checked, hover }) => (
                <>
                  <OptionBox
                    item={item}
                    isChecked={checked}
                    isHovered={hover}
                    boxSize={boxSize}
                    tone={tone}
                  />
                  <OptionLabel
                    item={item}
                    isChecked={checked}
                    labelClassName={labelClassName}
                    tone={tone}
                  />
                </>
              )}
            </Radio>
          );

          // Disabled controls don't fire mouse events — wrap so react-tooltip can
          // still anchor on hover.
          if (item.dataTooltipId) {
            return (
              <span
                key={item.value}
                data-tooltip-id={item.dataTooltipId}
                data-tooltip-content={item.dataTooltipContent}
                className="inline-flex min-w-0"
              >
                {radio}
              </span>
            );
          }

          return <span key={item.value}>{radio}</span>;
        })}
      </RadioGroup>
    );
  }

  return (
    <fieldset className={fieldsetClassName}>
      {items.map((item) => {
        const inputId = `${idPrefix}-${item.value}`;
        const isChecked = selected[item.value];

        return (
          <Checkbox
            key={item.value}
            id={inputId}
            checked={isChecked}
            disabled={item.disabled}
            title={item.title}
            data-tooltip-id={item.dataTooltipId}
            data-tooltip-content={item.dataTooltipContent}
            onChange={() => onChange(item.value)}
            className={`group flex min-w-0 items-center gap-2 ${item.disabled ? "cursor-default" : "cursor-pointer"} ${itemClassName}`}
          >
            {({ checked, hover }) => (
              <>
                <OptionBox
                  item={item}
                  isChecked={checked}
                  isHovered={hover}
                  boxSize={boxSize}
                  tone={tone}
                />
                <OptionLabel
                  item={item}
                  isChecked={checked}
                  labelClassName={labelClassName}
                  tone={tone}
                />
              </>
            )}
          </Checkbox>
        );
      })}
    </fieldset>
  );
};

export default RadioCheckboxGroup;
