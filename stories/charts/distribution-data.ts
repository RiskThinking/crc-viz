// Illustrative samples shared by the distribution chart stories: seeded normal
// draws, so the stories are stable.
export function sample(n: number, mean: number, sd: number, seed: number): number[] {
  let state = seed;
  const rand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return (state + 1) / 4294967297;
  };
  return Array.from({ length: n }, () => {
    const z = Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand());
    return Math.max(0, mean + sd * z);
  });
}

export const series = [
  { id: "a", label: "Series A", values: sample(300, 12, 4, 1), percentile: 12, color: "#37bed6" },
  { id: "b", label: "Series B", values: sample(300, 18, 5, 2), percentile: 18, color: "#6DD58C" },
  { id: "c", label: "Series C", values: sample(300, 30, 8, 3), percentile: 30, color: "#E8714A" },
];

export const common = { series, unit: "units", baseline: 9, xTitle: "Value (units)" };

// Seven ridges: each distribution sits a little higher and wider than the last.
const ridgeColours = ["#37bed6", "#6DD58C", "#B5D95A", "#F2C94C", "#F2994A", "#E8714A", "#C0392B"];
export const ridgeSeries = Array.from({ length: 7 }, (_, i) => {
  const values = sample(300, 12 + i * 4, 4 + i * 0.9, 10 + i);
  const sorted = [...values].sort((a, b) => a - b);
  return {
    id: `s${i + 1}`,
    label: `Series ${i + 1}`,
    values,
    percentile: Math.round(sorted[Math.floor(sorted.length * 0.5)]),
    color: ridgeColours[i],
  };
});
