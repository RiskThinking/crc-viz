import { format as d3Format } from "d3-format";
import { select as d3Select } from "d3-selection";
import { PureComponent } from "react";
import {
  DEFAULT_PROPS,
  defaultSegmentValueFormatter,
  type GaugeConfig,
  type GaugeProps,
  getConfig,
  updateConfig,
} from "./config";
import type { NeedleFocus } from "./constants";
import { type GaugeRefs, render, update } from "./render";
import { isValidNumber } from "./util";

type State = { needleFocus: NeedleFocus };

// Props that only move or restyle the needles, or only change a text alternative that
// `updateReadings` rewrites in place. A change to any other prop (colours, sizes, formatters,
// links, labels...) is part of the drawing and redraws the gauge. The aria labels follow the
// scores, so they must not count as a redraw, or every score change would sweep from zero.
const LIVE_PROPS = new Set([
  "value",
  "value2",
  "needleFocus",
  "onNeedleHover",
  "svgAriaLabel",
  "needleAriaLabel",
  "needleAriaLabel2",
]);

const sameProp = (a: unknown, b: unknown) =>
  a === b ||
  (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]));

const drawingChanged = (prev: GaugeProps, next: GaugeProps) =>
  [...new Set([...Object.keys(prev), ...Object.keys(next)])].some(
    (key) =>
      !LIVE_PROPS.has(key) &&
      !sameProp(prev[key as keyof GaugeProps], next[key as keyof GaugeProps]),
  );

/**
 * The d3 gauge. Derived from react-d3-speedometer (palerdot, MIT), vendored at
 * v1.1.0 and extended: a second needle, needle focus and hover, needle links,
 * label styling. Drawing is imperative d3 inside a div; React only decides when
 * to redraw (`renderGauge`) or just move the needles (`updateReadings`).
 */
export class ReactSpeedometer extends PureComponent<GaugeProps, State> {
  static displayName = "ReactSpeedometer";
  static defaultProps = DEFAULT_PROPS;

  state: State = { needleFocus: null };
  private gaugeDiv: HTMLDivElement | null = null;
  private config!: GaugeConfig;
  private refs_: GaugeRefs | null = null;
  // When the needles last started moving, to tell a resize that cuts an animation short from one
  // that comes after it.
  private animatedAt = Number.NEGATIVE_INFINITY;

  componentDidMount() {
    this.renderGauge();
  }

  componentDidUpdate(prevProps: GaugeProps) {
    // A needle is only drawn for a valid value, so one that appears or goes
    // away (e.g. "No Data" to a score) needs a redraw, not just a move.
    const needleAppearsOrGoes =
      isValidNumber(this.props.value) !== isValidNumber(prevProps.value) ||
      isValidNumber(this.props.value2) !== isValidNumber(prevProps.value2);
    if (this.props.forceRender || drawingChanged(prevProps, this.props) || needleAppearsOrGoes) {
      // A redraw that only follows a resize or restyle keeps the needles where they were instead
      // of sweeping them up from zero again, which during a window drag would pin them at zero.
      // Not while a sweep is still running (e.g. the resize that fitHeight does just after the
      // first draw): snapping then would cut it short, so that redraw sweeps again as before.
      // Object.is: a missing score arrives as NaN, which `===` never finds equal to itself.
      const valuesSame = Object.is(this.props.value, prevProps.value) && Object.is(this.props.value2, prevProps.value2);
      const sweepDone = performance.now() - this.animatedAt >= (this.props.needleTransitionDuration ?? 500);
      this.renderGauge(this.refs_ !== null && valuesSame && !needleAppearsOrGoes && sweepDone);
    } else {
      this.updateReadings(prevProps);
    }
  }

  componentWillUnmount() {
    if (this.gaugeDiv) d3Select(this.gaugeDiv).selectAll("*").interrupt();
  }

  private setRef = (el: HTMLDivElement | null) => {
    this.gaugeDiv = el;
  };

  render() {
    return (
      <div
        ref={this.setRef}
        style={{ maxWidth: "100%", ...(this.props.fluidWidth ? {} : { width: this.props.width }) }}
      />
    );
  }

  private renderGauge(snap = false) {
    const parent = this.gaugeDiv?.parentElement;
    if (!this.gaugeDiv || !parent) return;
    if (!snap) this.animatedAt = performance.now();

    this.config = getConfig({
      props: this.props,
      parentWidth: parent.clientWidth,
      parentHeight: parent.clientHeight,
    });

    d3Select(this.gaugeDiv).select("svg").remove();

    this.refs_ = render({
      container: this.gaugeDiv,
      config: this.config,
      useDualSpeedometer: Boolean(this.props.useDualSpeedometer),
      value: this.props.value,
      value2: this.props.value2,
      onNeedleHover: (hover) => this.props.onNeedleHover?.(hover),
      setNeedleFocus: (needleFocus) => {
        if (this.state.needleFocus !== needleFocus) this.setState({ needleFocus });
      },
    });

    update({
      refs: this.refs_,
      newValue: this.props.value,
      newValue2: this.props.value2,
      config: this.config,
      useDualSpeedometer: Boolean(this.props.useDualSpeedometer),
      isNeedleFocused: false,
      snap,
    });
  }

  private updateReadings(prevProps: GaugeProps) {
    if (!this.refs_) return;
    // Only a changed score starts a sweep. A hover or focus change restyles the needles and must
    // not look like a sweep in progress, or a resize just after it would sweep up from zero again.
    if (!Object.is(this.props.value, prevProps.value) || !Object.is(this.props.value2, prevProps.value2)) {
      this.animatedAt = performance.now();
    }
    // New scores change the text alternatives, and a move does not redraw the svg.
    if (this.gaugeDiv) {
      const svg = d3Select(this.gaugeDiv).select("svg");
      svg.attr("aria-label", this.props.svgAriaLabel ?? null);
      svg.select('a[data-needle="needle"]').attr("aria-label", this.props.needleAriaLabel ?? null);
      svg.select('a[data-needle="needle2"]').attr("aria-label", this.props.needleAriaLabel2 ?? null);
    }
    // A focus change (hover, from the needle or from the title) only restyles the needles.
    const isNeedleFocused =
      this.config.needleFocus !== (this.props.needleFocus ?? null) || Boolean(this.state.needleFocus);
    this.config = updateConfig(this.config, {
      labelFormat: d3Format(this.props.valueFormat || ""),
      segmentValueFormatter: this.props.segmentValueFormatter || defaultSegmentValueFormatter,
      segmentColors: this.props.segmentColors ?? [],
      customLabelColors: this.props.customLabelColors ?? null,
      needleFocus: this.props.needleFocus || this.state.needleFocus,
    });

    update({
      refs: this.refs_,
      newValue: this.props.value,
      newValue2: this.props.value2,
      config: this.config,
      useDualSpeedometer: Boolean(this.props.useDualSpeedometer),
      isNeedleFocused,
    });
  }
}
