// Bundles each demo in src/demos/ into one self-contained ES module in
// content/_widgets/. MyST's {anywidget} directive copies only the single file
// it names into the site, so a widget can't import sibling files at runtime;
// everything except https:// imports is inlined here. Modeled on
// data-89-berkeley/notes-demo's demos/build.mjs.
//
// manim-web loads optional features with dynamic import() (MathJax, video export, Lottie, GLTF,
// Typst, ...). Without code splitting esbuild would inline all of them, including the 12 MB MathJax
// bundle. The plugin below points the MathJax import at src/lib/mathjax-stub.js (see
// src/lib/mathjax.js for why) and replaces every other one with a module that throws; the demos
// don't use those features.
//
// The *_mpl widgets (src/demos/*_mpl.js, helpers in src/mpl/) are plain SVG + DOM and don't use
// manim-web; the plugin below doesn't touch them.
//
// Usage:
//   node build.mjs                    build every demo
//   node build.mjs kmeans_playground  build only the named demo(s)
//   node build.mjs --watch            rebuild on change (unminified)

import * as esbuild from "esbuild";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(here, "src", "demos");
const outDir = path.join(here, "..", "content", "_widgets");

const args = process.argv.slice(2);
const watch = args.includes("--watch");
const only = args.filter((a) => !a.startsWith("--"));

const available = readdirSync(srcDir)
  .filter((f) => f.endsWith(".js"))
  .map((f) => f.slice(0, -3));
const unknown = only.filter((n) => !available.includes(n));
if (unknown.length) {
  console.error(`Unknown demo(s): ${unknown.join(", ")}. Available: ${available.join(", ")}`);
  process.exit(1);
}
const names = only.length ? only : available;

const manimDist = path.join(here, "node_modules", "manim-web", "dist");
const manimVersion = JSON.parse(readFileSync(path.join(manimDist, "..", "package.json"), "utf8")).version;
const stubFile = path.join(here, "src", "lib", "mathjax-stub.js");
let stubbed = 0;
const manimOptionalChunks = {
  name: "manim-optional-chunks",
  setup(build) {
    build.onResolve({ filter: /^\.\/.*\.js$/ }, (a) => {
      if (a.kind !== "dynamic-import" || path.dirname(a.importer) !== manimDist) return;
      stubbed++;
      if (/^\.\/MathJaxBundle-[\w-]+\.js$/.test(a.path)) {
        // the stub loads this same file from jsDelivr when it must, so check that it names it
        const want = `manim-web@${manimVersion}/dist/${a.path.slice(2)}`;
        if (!readFileSync(stubFile, "utf8").includes(want))
          throw new Error(`src/lib/mathjax-stub.js must load ${want}: update it after a manim-web upgrade`);
        return { path: stubFile };
      }
      return { path: a.path, namespace: "manim-stub" };
    });
    build.onLoad({ filter: /.*/, namespace: "manim-stub" }, (a) => ({
      contents: `throw new Error(${JSON.stringify(`manim-web chunk ${a.path} is not bundled in this widget`)});`,
      loader: "js",
    }));
  },
};

const options = {
  entryPoints: names.map((n) => ({ in: path.join(srcDir, `${n}.js`), out: n })),
  outdir: outDir,
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: !watch,
  legalComments: "none",
  loader: { ".css": "text" },
  external: ["https://*"],
  plugins: [manimOptionalChunks],
  logLevel: "info",
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
  // the *_mpl widgets don't use manim-web; only check when a manim-web widget was built
  if (!stubbed && names.some((n) => !n.endsWith("_mpl"))) throw new Error("no manim-web dynamic imports were stubbed: did manim-web change how it loads MathJax?");
}
