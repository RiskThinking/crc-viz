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

type State = { needleFocus: NeedleFocus };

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

  componentDidMount() {
    this.renderGauge();
  }

  componentDidUpdate(prevProps: GaugeProps) {
    if (
      this.props.forceRender ||
      this.props.useDualSpeedometer !== prevProps.useDualSpeedometer ||
      this.props.width !== prevProps.width ||
      this.props.height !== prevProps.height
    ) {
      this.renderGauge();
    } else {
      this.updateReadings();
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

  private renderGauge() {
    const parent = this.gaugeDiv?.parentElement;
    if (!this.gaugeDiv || !parent) return;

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
      setTooltipPosition: (position) => this.props.setTooltipPosition?.(position),
      setNeedleFocus: (needleFocus) => this.setState({ needleFocus }),
    });

    update({
      refs: this.refs_,
      newValue: this.props.value,
      newValue2: this.props.value2,
      config: this.config,
      useDualSpeedometer: Boolean(this.props.useDualSpeedometer),
      isNeedleFocused: false,
    });
  }

  private updateReadings() {
    if (!this.refs_) return;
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
