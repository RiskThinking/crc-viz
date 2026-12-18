import { expect, test } from "vitest";
import { describeSpeedometer } from "./speedometer-chart";

test("the default text alternative gives each entity's name and score", () => {
  expect(
    describeSpeedometer(
      { label: "Focus", description: "Acme", value: 62 },
      { label: "Benchmark", description: "Peers", value: 48 },
    ),
  ).toBe("Speedometer. Focus Acme: 62%. Benchmark Peers: 48%.");
});

test("a single needle, a text value and a missing name still read sensibly", () => {
  expect(describeSpeedometer({ value: 0.4 })).toBe("Speedometer. Score: < 1%.");
  expect(describeSpeedometer({ description: "Acme", value: "No Assets" })).toBe("Speedometer. Acme: No Assets.");
  expect(describeSpeedometer({ description: "Acme", value: null })).toBe("Speedometer. Acme: No Data.");
});
