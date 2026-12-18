#!/usr/bin/env node
/**
 * Installs the packed tarball into a throwaway Vite + Tailwind v4 app, as a user would, and checks that
 * the app builds with every public entry point and that the package's own code renders to a string in Node.
 *
 *   node scripts/check-package.mjs [reactMajor]     (default 19; run it once per React version you support)
 *
 * Set CRC_VIZ_TARBALL to a .tgz to test it instead of packing the repository.
 * Set CRC_VIZ_OVERRIDES to a JSON object to pin transitive dependencies in the throwaway apps (npm "overrides"),
 * for example when the registry serves a broken release: CRC_VIZ_OVERRIDES='{"@tanstack/virtual-core":"3.22.1"}'.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const reactMajor = process.argv[2] ?? "19";
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const NAME = pkg.name;
const overrides = process.env.CRC_VIZ_OVERRIDES ? JSON.parse(process.env.CRC_VIZ_OVERRIDES) : undefined;
const run = (cmd, args, cwd, extra = {}) =>
  execFileSync(cmd, args, { cwd, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8", ...extra });
const step = (text) => console.log(`\n▸ ${text}`);
const fail = (text) => {
  console.error(`\n✗ ${text}`);
  process.exitCode = 1;
};

const work = mkdtempSync(join(tmpdir(), "crc-viz-check-"));
try {
  step("Pack the package");
  let tarball = process.env.CRC_VIZ_TARBALL;
  if (!tarball) {
    // `prepack` builds the library and prints to stdout, so find the tarball rather than parse the output.
    run("npm", ["pack", "--pack-destination", work], root);
    tarball = join(work, readdirSync(work).find((f) => f.endsWith(".tgz")));
  }
  console.log(tarball);

  step(`Install it into a consumer app (React ${reactMajor}, Vite, Tailwind v4)`);
  const app = join(work, "app");
  mkdirSync(join(app, "src"), { recursive: true });
  const dev = pkg.devDependencies;
  writeFileSync(
    join(app, "package.json"),
    JSON.stringify({
      name: "crc-viz-consumer-check",
      private: true,
      type: "module",
      overrides,
      dependencies: { react: `^${reactMajor}`, "react-dom": `^${reactMajor}` },
      devDependencies: { vite: dev.vite, tailwindcss: dev.tailwindcss, "@tailwindcss/vite": dev["@tailwindcss/vite"] },
    }),
  );
  run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], app);
  run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", tarball], app);

  const installed = join(app, "node_modules", NAME);
  const missing = Object.values(pkg.exports)
    .flatMap((e) => (typeof e === "string" ? [e] : Object.values(e)))
    .map((p) => join(installed, p))
    .filter((p) => !existsSync(p));
  if (missing.length) fail(`The tarball lacks files its "exports" point to:\n  ${missing.join("\n  ")}`);

  step("Build an app that imports every public entry point");
  writeFileSync(
    join(app, "index.html"),
    '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.js"></script></body></html>',
  );
  writeFileSync(
    join(app, "src", "style.css"),
    [
      '@import "tailwindcss";',
      '@import "maplibre-gl/dist/maplibre-gl.css";',
      `@import "${NAME}/maps/tailwind-tokens.css";`,
      `@source "../node_modules/${NAME}/dist";`,
    ].join("\n"),
  );
  writeFileSync(
    join(app, "src", "main.js"),
    `import "./style.css";
import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { CRCMap, setMapWorkerUrl } from "${NAME}/maps";
import { BarLineChart, CurveChart, DensityAreaChart, DonutChart, HistogramChart, RidgelineChart, SpeedometerChart } from "${NAME}/charts";
setMapWorkerUrl(workerUrl);
const box = (child) => h("div", { style: { height: 300 } }, child);
const series = [{ id: "a", label: "A", values: [1, 2, 3, 4, 5, 6] }];
createRoot(document.getElementById("root")).render([
  box(h(CRCMap, { source: { type: "FeatureCollection", features: [] } })),
  box(h(CurveChart, { series: [{ id: "a", label: "A", points: [{ x: 1, y: 2 }, { x: 2, y: 3 }] }] })),
  box(h(BarLineChart, { categories: ["x"], bars: [{ id: "b", label: "B", values: [1] }] })),
  box(h(DensityAreaChart, { series })), box(h(HistogramChart, { series })), box(h(RidgelineChart, { series })),
  box(h(DonutChart, { slices: [{ id: "a", label: "A", value: 1 }] })),
  box(h(SpeedometerChart, { focus: { value: 50 } })),
].map((el, i) => h("div", { key: i }, el)));
`,
  );
  writeFileSync(
    join(app, "vite.config.js"),
    `import { defineConfig } from "vite";\nimport tailwindcss from "@tailwindcss/vite";\nexport default defineConfig({ plugins: [tailwindcss()], logLevel: "warn" });\n`,
  );
  run("npx", ["vite", "build"], app);

  const assets = join(app, "dist", "assets");
  const files = readdirSync(assets);
  const css = files.filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(assets, f), "utf8")).join("\n");
  if (!css.includes(".maplibregl-map")) fail("The built CSS lacks MapLibre's own stylesheet.");
  if (!css.includes("--color-panel-dark")) fail("The built CSS lacks the map's Tailwind tokens (tailwind-tokens.css did not apply).");
  const workerFile = files.find((f) => /maplibre-gl-worker/.test(f));
  if (!workerFile) fail("The MapLibre worker was not emitted as an asset.");
  // A side-effect-only import can be tree-shaken away, leaving the asset emitted but never given to MapLibre.
  const js = files.filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(assets, f), "utf8")).join("\n");
  if (workerFile && !js.includes(workerFile)) fail("The built app never passes the MapLibre worker URL to MapLibre (the setMapWorkerUrl call was dropped).");

  step("Server-render every chart and the map, through Vite's SSR build, as a framework would");
  writeFileSync(
    join(app, "src", "ssr.js"),
    `import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { CRCMap, setMapWorkerUrl } from "${NAME}/maps";
setMapWorkerUrl(workerUrl);
import { BarLineChart, CurveChart, DonutChart, SpeedometerChart } from "${NAME}/charts";
const out = [
  h(CRCMap, { source: { type: "FeatureCollection", features: [] } }),
  h(CurveChart, { series: [{ id: "a", label: "A", points: [{ x: 1, y: 2 }] }] }),
  h(BarLineChart, { categories: ["x"], bars: [{ id: "b", label: "B", values: [1] }] }),
  h(DonutChart, { slices: [{ id: "a", label: "A", value: 1 }] }),
  h(SpeedometerChart, { focus: { value: 50 } }),
].map((el) => renderToString(el).length);
console.log("rendered", out.join(", "), "characters");
`,
  );
  writeFileSync(
    join(app, "vite.ssr.config.js"),
    `import { defineConfig } from "vite";
export default defineConfig({
  logLevel: "warn",
  ssr: { noExternal: ["${NAME}"] },
  build: { ssr: "src/ssr.js", outDir: "dist-ssr", emptyOutDir: true },
});
`,
  );
  try {
    run("npx", ["vite", "build", "-c", "vite.ssr.config.js"], app);
    console.log(run("node", [join("dist-ssr", "ssr.js")], app).trim());
  } catch {
    fail("Server-rendering the package failed.");
  }

  step("Run Vite's dev server (dependency optimizer and externalised server render), as in development");
  writeFileSync(
    join(app, "dev-check.mjs"),
    `import { createServer, createLogger } from "vite";
const problems = [];
const logger = createLogger("warn");
const record = (msg) => problems.push(String(msg));
logger.error = record;
logger.warn = (msg) => /UNLOADABLE|Could not load|self is not defined|Failed to/.test(String(msg)) && record(msg);
const server = await createServer({ configFile: "vite.config.js", customLogger: logger, logLevel: "warn", server: { port: 0, host: "127.0.0.1" } });
await server.listen();
const base = server.resolvedUrls.local[0];
try {
  // Client: the page and the module graph it imports, which starts the dependency optimizer.
  await fetch(base);
  const main = await fetch(base + "src/main.js");
  if (!main.ok) problems.push("GET /src/main.js answered " + main.status);
  await server.waitForRequestsIdle?.();
  await new Promise((r) => setTimeout(r, 4000));
  // Server: load the same code the way a framework's dev server does, with dependencies externalised.
  await server.ssrLoadModule("/src/ssr.js");
} catch (e) {
  problems.push(String(e && e.stack || e));
} finally {
  await server.close();
}
if (problems.length) { console.error(problems.join("\\n---\\n")); process.exit(1); }
console.log("dev server ok");
`,
  );
  try {
    run("node", ["dev-check.mjs"], app);
  } catch {
    fail("Vite's dev server failed on the package (see the errors above).");
  }

  step("Build the map with webpack 5, which has no Vite worker import, and pass it the worker URL");
  const wp = join(work, "webpack-app");
  mkdirSync(join(wp, "src"), { recursive: true });
  writeFileSync(
    join(wp, "package.json"),
    JSON.stringify({
      name: "crc-viz-webpack-check",
      private: true,
      overrides,
      dependencies: { react: `^${reactMajor}`, "react-dom": `^${reactMajor}` },
      devDependencies: { webpack: "^5", "webpack-cli": "^6", "css-loader": "^7", "style-loader": "^4" },
    }),
  );
  run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], wp);
  run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", tarball], wp);
  writeFileSync(
    join(wp, "src", "main.js"),
    `import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import "maplibre-gl/dist/maplibre-gl.css";
import { CRCMap, setMapWorkerUrl } from "${NAME}/maps";
import { BarLineChart } from "${NAME}/charts";
setMapWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
createRoot(document.getElementById("root")).render([
  h(CRCMap, { key: "m", source: { type: "FeatureCollection", features: [] } }),
  h(BarLineChart, { key: "c", categories: ["x"], bars: [{ id: "b", label: "B", values: [1] }] }),
]);
`,
  );
  writeFileSync(
    join(wp, "webpack.config.cjs"),
    `module.exports = {
  mode: "production",
  entry: "./src/main.js",
  output: { path: __dirname + "/dist", filename: "main.js" },
  module: { rules: [{ test: /\\.css$/, use: ["style-loader", "css-loader"] }] },
  performance: { hints: false },
};
`,
  );
  try {
    run("npx", ["webpack"], wp);
    const wpFiles = readdirSync(join(wp, "dist"));
    if (!wpFiles.some((f) => /worker/.test(f) || f.endsWith(".mjs"))) fail("webpack did not emit the MapLibre worker file.");
  } catch {
    fail("The webpack build failed.");
  }

  if (!process.exitCode) console.log(`\n✓ The packed package works in a React ${reactMajor} app.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
