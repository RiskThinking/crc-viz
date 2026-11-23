import path from "node:path";
import { defineConfig } from "vite";
import fs from "node:fs";

const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, "package.json"), "utf8"));

// Every dependency stays external: the consuming Vite app resolves them, and
// handles the MapLibre worker (`?worker&url`) and CSS imports itself.
const external = [
  ...Object.keys(pkg.dependencies),
  ...Object.keys(pkg.peerDependencies),
  "react/jsx-runtime",
].map((name) => new RegExp(`^${name}(/.*)?$`));

export default defineConfig({
  esbuild: { jsx: "automatic" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: {
        maps: path.resolve(__dirname, "src/maps/index.tsx"),
        charts: path.resolve(__dirname, "src/charts/index.ts"),
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: { external },
  },
});
