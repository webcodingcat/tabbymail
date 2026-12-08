// Bundles the Electron entries: main and engine (utility process) as ES
// modules, the preload as CommonJS (a sandboxed preload cannot import).
import { build } from "esbuild";

const common = {
  bundle: true,
  platform: "node",
  target: "node24",
  sourcemap: true,
  // Native modules stay external and are listed in this package's dependencies.
  external: ["electron"],
  logLevel: "warning",
};

await Promise.all([
  build({
    ...common,
    entryPoints: ["src/main.ts"],
    outfile: "build/main.js",
    format: "esm",
  }),
  build({
    ...common,
    entryPoints: ["src/utility.ts"],
    outfile: "build/utility.js",
    format: "esm",
  }),
  build({
    ...common,
    entryPoints: ["src/preload.cts"],
    outfile: "build/preload.cjs",
    format: "cjs",
  }),
]);
