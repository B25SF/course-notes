# Anywidget demos

Visualizations from [data100-viz](https://github.com/B25SF/data100-viz) that run inside the course notes as
[anywidgets](https://anywidget.dev), with no kernel. The setup follows Data 89's
[notes-demo](https://github.com/data-89-berkeley/notes-demo).

| Widget | Source in data100-viz |
|---|---|
| `kmeans_steps_mpl` | 05-pca-clustering, K-Means tab, all six steps |
| `kmeans_playground_mpl` | 05-pca-clustering, K-Means playground tab |
| `hier_playground_mpl` | 05-pca-clustering, Hierarchical playground tab |

The `_mpl` widgets are the ones in the chapter. They are plain SVG + HTML, styled like the notes' matplotlib
figures. `kmeans_steps`, `kmeans_playground` and `hier_playground` (no suffix) are the first version, built on
manim-web. They are still built, for comparison, but aren't embedded.

## Build

You need Node 22 or later.

```bash
cd demos
npm ci            # first time only
npm run build     # bundles src/demos/*.js into content/_widgets/*.js
```

`content/_widgets/` is build output and isn't committed, so run `npm run build` before building the book.

## Preview

From the repo root, with Jupyter Book 2 installed (`pip install "jupyter-book>=2"` or `npm install -g jupyter-book`):

```bash
jupyter-book start          # live preview at http://localhost:3000/clustering
jupyter-book build --html   # static site in _build/html
python -m http.server 8000 -d _build/html   # then open http://localhost:8000/clustering/
```

After editing `demos/src/`, run `npm run build` again and reload the page.

## Using a widget in a chapter

````md
```{anywidget} ../_widgets/kmeans_playground_mpl.js
{}
```
````

The path is relative to the chapter file. The JSON body is the widget's model; these widgets have no settings.
Without a `:class:`, the widget is as wide as the text column, like the figures.

## Layout

- `src/demos/*_mpl.js`: the matplotlib-style widgets, one file each.
- `src/mpl/fig.js`: what they share: page setup, KaTeX, SVG axes, markers, dragging, and the flying-number
  animation.
- `src/demos/*.js` (no suffix): the manim-web widgets. Each calls `mount()` with the tab it shows.
- `src/lib/pca_clustering.js`: the 05-pca-clustering page code, copied from data100-viz and wrapped in
  `mount(el, ...)`. Lines changed for the port are marked `PORT:`.
- `src/lib/shell.js`: the page's HTML and CSS around the canvas.
- `src/lib/mathjax.js`, `src/lib/mathjax-stub.js`: where manim-web's MathJax comes from.
- `build.mjs`: esbuild, one self-contained ES module per widget.
