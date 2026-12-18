import path from "node:path";
import { defineConfig } from "vite";
import fs from "node:fs";

const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "package.json"), "utf8"));

// Every dependency stays external: the consuming app resolves them and handles the CSS import
// itself. No published file uses a bundler-specific import (such as Vite's `?worker&url`), which
// breaks when the dev server leaves the package external.
const external = [
  ...Object.keys(pkg.dependencies),
  ...Object.keys(pkg.peerDependencies),
  "react/jsx-runtime",
].map((name) => new RegExp(`^${name}(/.*)?$`));

// The speedometer gauge is derived from react-d3-speedometer (MIT), whose licence
// asks for its notice to travel with copies of the code. Put it at the top of the
// charts bundle, which contains the gauge.
const gaugeLicence = fs
  .readFileSync(
    path.resolve(import.meta.dirname, "src/charts/speedometer-chart/gauge/LICENSE-react-d3-speedometer"),
    "utf8",
  )
  .trim();
const chartsBanner = `/*! react-d3-speedometer (derived code in SpeedometerChart)\n\n${gaugeLicence}\n*/`;

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: {
        maps: path.resolve(import.meta.dirname, "src/maps/index.tsx"),
        charts: path.resolve(import.meta.dirname, "src/charts/index.ts"),
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rolldownOptions: {
      external,
      output: { banner: (chunk) => (chunk.name === "charts" ? chartsBanner : "") },
    },
  },
});
