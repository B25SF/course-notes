# Anywidget demo: data100-viz inside the course notes

A proof of concept on the `anywidget-demo` branch of this fork. Three visualizations from data100-viz's
05-pca-clustering topic run as anywidgets in `content/clustering/clustering.md`. They run in the reader's
browser with no kernel. Build and preview steps are in [demos/README.md](demos/README.md).

On this branch, `myst.yml` lists only the clustering chapter, so the demo site is that one page. Restore the full
table of contents before merging anything back.

Source: data100-viz `05-pca-clustering/src/main.js` and `src/index.html` at local commit `bd0f71f`.

## Matplotlib-style version (what the chapter now uses)

`clustering.md` now embeds `kmeans_steps_mpl`, `kmeans_playground_mpl` and `hier_playground_mpl`. They redraw the
same three views as plain SVG + HTML in the style of the notes' matplotlib/seaborn figures: white background,
light grid, thin dark spines, tab10 colors, small round markers with white edges, "X" markers for centers,
DejaVu Sans–like axis text, and light HTML controls. Math is KaTeX (one copy from jsDelivr, shared by all
widgets). There is no manim-web, WebGL or MathJax. The manim-web versions below are still built, for comparison,
but aren't embedded.

| | manim-web version | matplotlib-style version |
|---|---|---|
| Size per widget (gzip -9) | ~403 KB | ~5 KB (+ KaTeX from jsDelivr, shared) |
| MathJax from jsDelivr | 0.7 MB (or 3.6 MB) | none |
| Width | `col-page-right` (wider than the text) | the body column, like the text and the PNG figures (679 px at a 1280 px window) |
| Code | 1239-line copy of `main.js` + shell | `src/mpl/fig.js` (shared helpers, ~320 lines) + ~140–355 lines per widget |

- **Flying numbers.** `kmeans_steps` has all six steps of the data100-viz K-Means tab. In the assign steps, each
  point's and center's coordinates fly into $d^2$; in the update step, the cluster's coordinates fly into each
  average, and the averages into the new centers. Each number gets a light highlight while it moves (Web Animations
  API). In `kmeans_playground`, each **Iterate** flies the averages into the centers' coordinates while the centers
  move there.
- **Steps.** Back is instant. Next during an animation finishes the current step at once. Replay replays the current
  step.
- **Dark mode.** The figure stays white, like the PNG figures.
- Everything lives inside `render()`. Each widget returns a cleanup function that stops its animations and empties
  `el`. Tested with two copies of each widget on one page and with cleanup during an animation.
- **Hover and keys.** Hovering a point shows its coordinates and its squared distance to each center. The step
  widget has step dots and takes ← / → while it has focus.
- **Differences from data100-viz.** The step widget opens on step 1 without the intro animation (axes drawing in).
  Colors are tab10 instead of 3Blue1Brown's.
  `hier_playground` has no flying numbers: its numbers change on every drag, so nothing waits to be computed.
  The behavior is otherwise the same: the data, the 0.5-grid snapping, the converged check, inertia, the
  dendrogram scaling and the merge table.

## The manim-web version (first demo)

### Result per widget

| Widget | Where in clustering.md | Status |
|---|---|---|
| `kmeans_steps`: K-Means tab steps 1–3, with ← / Next → / Replay and step dots | after "…the clustering is complete!" | Works. Step 3 flies B's and each center's coordinates into $d^2(B, c)$ (manim-web, WebGL, MathJax TeX on the canvas, KaTeX captions). |
| `kmeans_playground` | end of "Minimizing Inertia" | Works: drag centers and points, Iterate to convergence, inertia readout. |
| `hier_playground` | end of "Clustering, Dendrograms, and Intuition" | Works: drag points, linkage select, cut slider, KaTeX merge table over the canvas. |

Checked in headless Chromium against `jupyter-book build --html` (served locally) and `jupyter-book start`:

- Each widget renders and responds to the interactions above.
- Two instances of each widget on one page stay independent: different drags, different steps, and both stepping at
  the same moment.
- Removing a widget while it animates (MyST's in-app navigation, and a manual mount and cleanup) leaves no
  errors, and its canvas and WebGL context are released.
- No widget request fails or returns 4xx.

## Cost of the port

| | Lines |
|---|---|
| `src/lib/pca_clustering.js` | 1239, of which 1148 code lines; 1098 identical to `main.js`, 50 new or changed |
| `src/lib/shell.js` (page HTML and CSS) | 118; 89 lines identical to `index.html`, 18 new or changed |
| `mathjax.js` + `mathjax-stub.js` | 32 code lines, new |
| 3 widget entry files | 5 code lines each |
| `build.mjs` | 63 code lines, about 25 more than notes-demo's (the manim-web plugin) |

About a dozen lines of the copied code were dropped: the tab bar, `#tab/step` URL sync, and `window.__*` hooks.
Every change in the copied code is marked `PORT:`.

**Approach.** The original is one page whose state lives in module-level variables. Here those ~1100 lines
are pasted inside `mount(el, pick)`, so each widget instance gets its own copy of every variable. All instances
of one widget share one module (MyST imports the same URL), so module-level state would collide; the closure
avoids that without editing the code.

**Globals and page assumptions that had to change:**

- `document.getElementById(x)` → `$(x)` = `el.querySelector('#x')` (6 places).
- `document.querySelectorAll` → `el.querySelectorAll`.
- `window.__goTo/__open/__cur/__busy/__err/__scene` → the same hooks on `el`, for tests.
- `document` keydown listener (→ / ← / Space) → a listener on the widget's root, which can take focus. On
  `document` it would hijack the book's scrolling keys.
- `location.hash` / `shared/nav.js` (contents panel, `#tab/step`): dropped.
- `shared/stage-fit.js` (one global ResizeObserver on `#stage`): one per instance, disconnected on cleanup.
- `:root`, `html` and `body` CSS rules → `.d100` (the shadow root has none of them).
- Initial load: `nav.start()` → `loadMathJax()`, then open the one tab.
- New: a cleanup function (`dead` flag, `forceContextLoss()`, `scene.dispose()`, empty `el`).
- New: guards so a step that finishes after cleanup doesn't touch removed elements. Without them, a test run hit
  `TypeError: Cannot set properties of null` in `bind()`.

**Not reused.** These playgrounds use the shared manim-web scene for everything except the info lines. They need
manim-web, WebGL and TeX, so they couldn't be redrawn in plain SVG without a rewrite.

## Bundle sizes

Each widget is one self-contained ES module (MyST copies only the named file).

| File | Raw | gzip -9 |
|---|---|---|
| `kmeans_steps.js` | 1.46 MB | 403 KB |
| `kmeans_playground.js` | 1.46 MB | 403 KB |
| `hier_playground.js` | 1.46 MB | 403 KB |

Almost all of each file is manim-web (~850 KB minified, with its own KaTeX) and three.js (~570 KB). The
widget code is ~31 KB. The three files don't share code, so the clustering page downloads manim-web three times
(~1.2 MB gzipped together). Three copies of three.js also log `THREE.WARNING: Multiple instances of Three.js
being imported` (a warning, harmless here). Sharing one copy would need manim-web hosted as one ES module at an
absolute URL. MyST copies only the single named file, so relative imports to a shared chunk don't work.

Loaded from jsDelivr at run time and shared by all widgets on a page:

| What | gzip | When |
|---|---|---|
| MathJax 3 `tex-svg-full.js` | 0.7 MB | normally |
| manim-web's MathJax 4 bundle | 3.6 MB | only when `window.MathJax` already belongs to another script (see below) |
| KaTeX 0.19.1 (auto-render, CSS, fonts) | ~0.1 MB | always |

For comparison, the standalone data100-viz page loads ~0.5 MB gzipped of JavaScript (`main.js` and its chunks) and
the 3.6 MB MathJax 4 bundle.

## TeX and MathJax

manim-web's `MathTex` (every label on the canvas, including point names and tick numbers) turns TeX into
vector paths with MathJax. manim-web imports its own MathJax 4 bundle with a dynamic `import()`. It is 12 MB,
3.6 MB gzipped. Without code splitting, esbuild would have inlined it into every widget.

**What I chose.** `build.mjs` replaces that import with `src/lib/mathjax-stub.js`. Before a widget creates any
TeX, `loadMathJax()` loads MathJax 3 (`tex-svg-full.js`, 0.7 MB gzipped) from jsDelivr into `window.MathJax`.
The stub then throws, and manim-web uses its built-in fallback to `window.MathJax`, a code path it already has.
The script tag has an id, so the separate widget bundles on a page load it once.

**Why this and not the alternatives:**

- KaTeX alone: `MathTex` has no KaTeX path. manim-web's `MathTexImage` can use KaTeX, but it rasterizes to a
  texture, a different class with a different API, so every helper would change.
- Unicode labels: would change what students see on every step and remove the TeX the fly demo is about.
- MathJax 4 from an absolute URL: works and needs no global, but costs 3.6 MB.

**Problem found and handled.** The PCA chapter's notebook outputs load MathJax 2.7.5 into `window.MathJax`. With
`jupyter-book start`, moving from PCA to Clustering inside the app keeps that object. Replacing it broke
MathJax 2 (`Cannot read properties of undefined (reading 'STATE')`, plus `removeChild` errors). Now
`loadMathJax()` leaves a `window.MathJax` it didn't create alone. In that case the stub loads manim-web's MathJax 4
bundle from jsDelivr instead (no global, 3.6 MB). Tested in both orders.

Captions and the HTML tables over the canvas use KaTeX auto-render, as in the original. It is imported from
jsDelivr as an `https://` module, which esbuild leaves external, so the widgets share one copy. Its CSS is linked
inside each shadow root and also once in the page `<head>`, because Chrome ignores `@font-face` inside a shadow
root.

## MyST and Shadow DOM gotchas

- Each widget is in its own open shadow root. Page CSS doesn't reach in, so the original `<style>` block is
  injected per instance, with `:root`, `html` and `body` rules rewritten.
- `@font-face` inside a shadow root is ignored by Chrome, so KaTeX fonts must be declared at document level (see
  above).
- Two copies of the same widget import the same module URL, so they share module-level state. Everything has to
  live inside `render()`.
- MyST calls the `render()` return value when the widget is removed (in-app navigation). Without
  `forceContextLoss()`, repeated navigation left WebGL contexts for the garbage collector, and Chrome warned
  `Too many active WebGL contexts`. With it, manim-web logs `Renderer: WebGL context lost` on removal
  (expected; a warning).
- In the static build served from `_build/html`, clicking another chapter tries an in-app load of
  `/<page>.data`. That returns 404, and the browser then does a full page load. This happens on every chapter and
  isn't caused by the widgets. With `jupyter-book start` the navigation stays in-app.
- MyST copies the widget to `_public/<name>-<hash>.js`. Old hashed copies stay in `_build/site/public` until
  `_build` is deleted.
- `:class: col-page-right` (as notes-demo uses) gives the canvas ~1000 px at a 1400 px window. The book's
  collapsed "Contents" box in the right margin then overlaps the widget's top-right corner. The default body column
  (~680 px) avoids that, but the HTML tables over the canvas get very small.
- The widgets keep data100-viz's black background in the light book theme.
- Headless Chrome with SwiftShader (software WebGL) drops to 2–3 frames per second once a scene has many TeX
  objects. The standalone data100-viz page does the same in that setup, so it isn't caused by the port.
  Screenshots there time out. With the GPU (`--use-angle=d3d11`) everything runs at 60 fps.
- Accessibility: the canvas content isn't exposed to screen readers. The data100-viz WCAG gaps apply here too.
  The widget root has `role="group"`, an `aria-label` and keyboard focus. This repo's a11y workflow (myst-a11y)
  wasn't run.

## Before this could go to `main`

- `deploy.yml` must build the widgets before the book, as notes-demo's does, because `content/_widgets/` isn't
  committed:

  ```yaml
  - run: npm ci --prefix demos
  - run: npm run build --prefix demos
  ```

  Without these steps, the MyST build can't find `../_widgets/*.js`.
- Decide whether one shared manim-web build, hosted at a fixed URL, is worth it to avoid downloading it once per
  widget.
- Captions and widget text follow data100-viz's style and haven't been reviewed by course staff.
