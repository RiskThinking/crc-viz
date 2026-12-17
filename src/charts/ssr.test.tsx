import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import {
  BarLineChart,
  CurveChart,
  DensityAreaChart,
  DonutChart,
  HistogramChart,
  RidgelineChart,
  SpeedometerChart,
} from "./index";

// No DOM here, as on a server: rendering to a string must not touch window, document or a canvas.
const series = [{ id: "a", label: "A", values: [1, 2, 3, 4, 5, 6, 7, 8, null, Number.NaN] }];

const charts = {
  CurveChart: <CurveChart series={[{ id: "a", label: "A", points: [{ x: 1, y: 2 }, { x: 2, y: 3 }] }]} />,
  BarLineChart: (
    <BarLineChart categories={["x", "y"]} bars={[{ id: "b", label: "B", values: [1, 2] }]} lines={[{ id: "l", label: "L", values: [2, 3] }]} />
  ),
  DensityAreaChart: <DensityAreaChart series={series} />,
  HistogramChart: <HistogramChart series={series} />,
  RidgelineChart: <RidgelineChart series={series} />,
  DonutChart: <DonutChart slices={[{ id: "a", label: "A", value: 60 }, { id: "b", label: "B", value: 40 }]} title="Acme" />,
  SpeedometerChart: <SpeedometerChart focus={{ label: "Focus", description: "Acme", value: 62 }} benchmark={{ value: 48 }} />,
};

for (const [name, element] of Object.entries(charts)) {
  test(`${name} renders to a string without a DOM`, () => {
    expect(typeof window).toBe("undefined");
    expect(renderToString(element).length).toBeGreaterThan(0);
  });
}

test("the charts that describe themselves do so in the server markup", () => {
  expect(renderToString(charts.BarLineChart)).toContain("Bar and line chart");
  expect(renderToString(charts.DonutChart)).toContain("A 60%");
});
