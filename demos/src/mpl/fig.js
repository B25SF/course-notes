// Shared helpers for the matplotlib-style widgets: page setup, KaTeX, a tiny SVG axes helper,
// dragging, and the "flying number" animation. Every widget bundle gets its own copy of this file
// (MyST copies one file per widget), so nothing here keeps module-level state: it all lives on the
// objects that the functions return.

// KaTeX from jsDelivr: esbuild leaves https:// imports external, so all widgets on a page share one copy.
import katex from 'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.mjs';

const KATEX_CSS = 'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css';

// matplotlib's "tab10" colors
export const COL = {
  blue: '#1f77b4',
  orange: '#ff7f0e',
  green: '#2ca02c',
  red: '#d62728',
  purple: '#9467bd',
  brown: '#8c564b',
  pink: '#e377c2',
  grey: '#7f7f7f',
  olive: '#bcbd22',
  cyan: '#17becf',
};
export const INK = '#262626'; // axes, ticks and labels, as in matplotlib
const GRID = '#e5e5e5';

const CSS = `
* { box-sizing: border-box; }
.fig { position: relative; background: #fff; color: #44403c; padding: 8px 10px 10px; border-radius: 4px;
  font-size: 15px; line-height: 1.5; }
.fig svg { display: block; width: 100%; height: auto; overflow: visible; }
.fig svg text { font-family: "DejaVu Sans", "Bitstream Vera Sans", ui-sans-serif, system-ui, sans-serif; fill: ${INK}; }
.cap { margin: 6px 0 0; min-height: 1.5em; }
.bar { display: flex; align-items: center; gap: 8px 14px; flex-wrap: wrap; margin-top: 8px; font-size: 14px; }
.bar label { display: flex; align-items: center; gap: 6px; }
button, select { font: inherit; font-size: 14px; color: ${INK}; background: #fff; border: 1px solid #c8c8c8;
  border-radius: 4px; padding: 2px 12px; cursor: pointer; }
select { padding: 2px 6px; }
button:hover:not(:disabled), select:hover { border-color: ${COL.blue}; }
button:disabled { opacity: .4; cursor: default; }
input[type=range] { accent-color: ${COL.blue}; width: 180px; }
.muted { color: #78716c; }
.num { display: inline-block; font-variant-numeric: tabular-nums; }
.drag { cursor: grab; touch-action: none; }
.drag:active { cursor: grabbing; }
.slot-wait { visibility: hidden; }
.fly { position: absolute; left: 0; top: 0; margin: 0; pointer-events: none; white-space: nowrap; z-index: 3; }
/* a number on its way, and where it came from, get a soft highlight */
.fly, .fly-src { background: #fff1a8; border-radius: 2px; box-shadow: 0 0 0 2px #fff1a8; }
/* hover annotation, like a matplotlib annotate() box */
.tip { position: absolute; z-index: 4; pointer-events: none; white-space: nowrap; background: #fff; color: ${INK};
  border: 1px solid #808080; border-radius: 4px; padding: 3px 7px; font-size: 12.5px; line-height: 1.4;
  font-family: "DejaVu Sans", "Bitstream Vera Sans", ui-sans-serif, system-ui, sans-serif; }
`;

/** Put the widget's CSS and root element into `el`. Returns the root (.fig). */
export function setup(el, css = '') {
  const link = () => Object.assign(document.createElement('link'), { rel: 'stylesheet', href: KATEX_CSS });
  // Chrome ignores @font-face inside a shadow root, so KaTeX's fonts must also be declared in the page.
  if (!document.getElementById('d100-katex-css'))
    document.head.appendChild(Object.assign(link(), { id: 'd100-katex-css' }));
  const style = document.createElement('style');
  style.textContent = CSS + css;
  const root = document.createElement('div');
  root.className = 'fig';
  el.replaceChildren(link(), style, root);
  return root;
}

// ─────────────── math ───────────────
const KOPTS = { throwOnError: false, strict: false, trust: (c) => c.command === '\\htmlClass' };
/** TeX → HTML. Wrap a number in \htmlClass{name}{...} to make it a fly source or slot. */
export const tex = (s) => katex.renderToString(s, KOPTS);
/** Text with $...$ math in it → HTML. */
export const withMath = (s) => s.replace(/\$([^$]+)\$/g, (_, m) => tex(m));

// ─────────────── SVG ───────────────
const NS = 'http://www.w3.org/2000/svg';
/** Create an SVG element. `html` (optional) becomes its innerHTML, e.g. tspans of a label. */
export function svg(tag, attrs = {}, parent = null, html = null) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
/** A label like matplotlib's mathtext $c_{blue}$: italic name, smaller subscript. */
export const subLabel = (name, sub) =>
  `<tspan font-style="italic">${name}</tspan><tspan dy="3" font-size="0.75em">${sub}</tspan>`;

/** "Nice" tick values covering [lo, hi], about n of them. */
export function niceTicks(lo, hi, n = 5) {
  const raw = (hi - lo) / n,
    p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

/**
 * One matplotlib-style axes inside `parent` (an <svg>): light grid, thin dark spines, outward ticks.
 * box = [left, top, width, height] in SVG units. Returns scales X, Y, their inverse, and layers
 * under (below the data) and top (above it). Call .draw({...}) again to change limits or ticks (the dendrogram
 * does). grid: false leaves out the vertical grid lines.
 */
export function axes(parent, { box, xlim, ylim, xticks, yticks, xlabel, ylabel, title, xtickLabels, grid = true }) {
  const [x0, y0, w, h] = box;
  const g = svg('g', {}, parent);
  const frame = svg('g', {}, g);
  const under = svg('g', {}, g);
  const data = svg('g', {}, g);
  const top = svg('g', {}, g);
  const ax = {
    box,
    xlim,
    ylim,
    X: (x) => x0 + ((x - ax.xlim[0]) / (ax.xlim[1] - ax.xlim[0])) * w,
    Y: (y) => y0 + h - ((y - ax.ylim[0]) / (ax.ylim[1] - ax.ylim[0])) * h,
    // SVG units → data units
    inv: (px, py) => [
      ax.xlim[0] + ((px - x0) / w) * (ax.xlim[1] - ax.xlim[0]),
      ax.ylim[0] + ((y0 + h - py) / h) * (ax.ylim[1] - ax.ylim[0]),
    ],
    under,
    data,
    top,
    draw(opts = {}) {
      Object.assign(this, opts);
      frame.replaceChildren();
      const xt = this.xticks || [],
        yt = this.yticks || [];
      svg('rect', { x: x0, y: y0, width: w, height: h, fill: '#fff' }, frame);
      for (const t of xt)
        if (this.grid)
          svg('line', { x1: ax.X(t), x2: ax.X(t), y1: y0, y2: y0 + h, stroke: GRID, 'stroke-width': 0.8 }, frame);
      for (const t of yt)
        svg('line', { x1: x0, x2: x0 + w, y1: ax.Y(t), y2: ax.Y(t), stroke: GRID, 'stroke-width': 0.8 }, frame);
      svg('rect', { x: x0, y: y0, width: w, height: h, fill: 'none', stroke: INK, 'stroke-width': 0.8 }, frame);
      xt.forEach((t, i) => {
        svg('line', { x1: ax.X(t), x2: ax.X(t), y1: y0 + h, y2: y0 + h + 3.5, stroke: INK, 'stroke-width': 0.8 }, frame);
        const lab = this.xtickLabels ? this.xtickLabels[i] : String(t);
        svg('text', { x: ax.X(t), y: y0 + h + 15, 'text-anchor': 'middle', 'font-size': 10.5, class: 'xt' }, frame, lab);
      });
      for (const t of yt) {
        svg('line', { x1: x0 - 3.5, x2: x0, y1: ax.Y(t), y2: ax.Y(t), stroke: INK, 'stroke-width': 0.8 }, frame);
        svg('text', { x: x0 - 6, y: ax.Y(t) + 3.6, 'text-anchor': 'end', 'font-size': 10.5 }, frame, String(t));
      }
      if (this.xlabel)
        svg('text', { x: x0 + w / 2, y: y0 + h + 31, 'text-anchor': 'middle', 'font-size': 12 }, frame, this.xlabel);
      if (this.ylabel)
        svg(
          'text',
          { x: x0 - 28, y: y0 + h / 2, 'text-anchor': 'middle', 'font-size': 12, transform: `rotate(-90 ${x0 - 28} ${y0 + h / 2})` },
          frame,
          this.ylabel,
        );
      if (this.title) svg('text', { x: x0 + w / 2, y: y0 - 7, 'text-anchor': 'middle', 'font-size': 12.5 }, frame, this.title);
    },
  };
  ax.draw({ xticks, yticks, xlabel, ylabel, title, xtickLabels, grid });
  return ax;
}

/** A data point: small round marker with a thin white edge (seaborn style), plus a bold name label. */
export function pointMarker(parent, name, { left = false } = {}) {
  const g = svg('g', {}, parent);
  svg('circle', { r: 11, fill: 'transparent', class: 'hit' }, g); // a bigger target for the mouse or a finger
  const dot = svg('circle', { r: 5.2, stroke: '#fff', 'stroke-width': 1, class: 'dot' }, g);
  const label = svg(
    'text',
    { x: left ? -7 : 7, y: -6, 'text-anchor': left ? 'end' : 'start', 'font-size': 11.5, 'font-weight': 'bold' },
    g,
    name,
  );
  const title = svg('title', {}, g);
  return {
    g,
    set(px, py, color, tip) {
      g.setAttribute('transform', `translate(${px} ${py})`);
      dot.setAttribute('fill', color);
      label.style.fill = color === COL.grey ? INK : color;
      if (tip != null) title.textContent = tip;
    },
    dot,
    label,
  };
}

/** A cluster center: matplotlib's filled "X" marker with a dark edge, plus a label like c_blue. */
export function centerMarker(parent, color, labelHtml) {
  const g = svg('g', {}, parent);
  svg('circle', { r: 12, fill: 'transparent', class: 'hit' }, g);
  const r = 7.5,
    t = 2.6; // half size and half arm width
  const d = `M${-r + t},${-r} L0,${-t} L${r - t},${-r} L${r},${-r + t} L${t},0 L${r},${r - t} L${r - t},${r} L0,${t} L${-r + t},${r} L${-r},${r - t} L${-t},0 L${-r},${-r + t} Z`;
  svg('path', { d, fill: color, stroke: INK, 'stroke-width': 0.9, 'stroke-linejoin': 'miter' }, g);
  const label = svg('text', { x: 10, y: 17, 'font-size': 12.5 }, g, labelHtml);
  label.style.fill = color;
  const title = svg('title', {}, g);
  return {
    g,
    label,
    // (dx, dy): where the label sits relative to the marker; a negative dx puts it on the left
    set(px, py, tip, [dx, dy] = [10, 17]) {
      g.setAttribute('transform', `translate(${px} ${py})`);
      label.setAttribute('x', dx);
      label.setAttribute('y', dy);
      label.setAttribute('text-anchor', dx < 0 ? 'end' : 'start');
      if (tip != null) title.textContent = tip;
    },
  };
}

/**
 * A hover box for markers. tip.attach(marker.g, () => html) shows it beside the marker's dot while the
 * pointer is over it (not while a button is held, so not during a drag). tip.hide() hides it.
 */
export function tooltip(root) {
  const box = document.createElement('div');
  box.className = 'tip';
  box.hidden = true;
  root.appendChild(box);
  const hide = () => (box.hidden = true);
  function show(node, html) {
    box.innerHTML = html;
    box.hidden = false;
    const rr = root.getBoundingClientRect(),
      b = (node.querySelector('.dot') || node).getBoundingClientRect();
    let x = b.right - rr.left + 8;
    if (x + box.offsetWidth > rr.width) x = b.left - rr.left - 8 - box.offsetWidth; // no room on the right
    box.style.left = `${x}px`;
    box.style.top = `${Math.max(0, (b.top + b.bottom) / 2 - rr.top - box.offsetHeight / 2)}px`;
  }
  return {
    hide,
    attach(node, html) {
      node.addEventListener('pointerenter', (e) => !e.buttons && show(node, html()));
      node.addEventListener('pointerleave', hide);
      node.addEventListener('pointerdown', hide);
    },
  };
}

/** Make `node` draggable. onMove gets the pointer position in SVG units of `svgRoot`. */
export function draggable(svgRoot, node, onMove, enabled = () => true) {
  node.classList.add('drag');
  node.addEventListener('pointerdown', (e) => {
    if (!enabled()) return;
    e.preventDefault();
    node.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svgRoot.getScreenCTM().inverse());
      onMove(p.x, p.y);
    };
    const up = () => {
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
    };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
  });
}

// ─────────────── K-Means ───────────────
export const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
export const fmt = (x) => String(Math.round(x * 100) / 100); // at most 2 decimals, as in data100-viz
export const mean = (ns, pts) => [0, 1].map((a) => ns.reduce((s, n) => s + pts[n][a], 0) / ns.length);
/** Each point joins its closer center (ties go to the first). Returns {name: 0 or 1}. */
export const assign = (pts, cs) =>
  Object.fromEntries(Object.keys(pts).map((n) => [n, d2(pts[n], cs[0]) <= d2(pts[n], cs[1]) ? 0 : 1]));
/** {name: k} → [names in cluster 0, names in cluster 1] */
export const groups = (a) => [0, 1].map((k) => Object.keys(a).filter((n) => a[n] === k));

/** Hover text for point n: its coordinates and its squared distance to each center (✓ on the closer one). */
export function distTip(n, p, cs, colors, names) {
  let h = `<b>${n}</b> = (${p.join(', ')})`;
  if (cs) {
    const ds = cs.map((c) => d2(p, c));
    h += ds
      .map((d, k) => `<div style="color:${colors[k]}">d²(${n}, c<sub>${names[k]}</sub>) = ${fmt(d)}${d === Math.min(...ds) ? ' ✓' : ''}</div>`)
      .join('');
  }
  return h;
}

// the part of the axes closer to c1 than to c2 (the plot rectangle clipped by the perpendicular bisector)
function halfBox(c1, c2, [x0, x1], [y0, y1]) {
  const poly = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const f = (p) => d2(p, c2) - d2(p, c1);
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % 4],
      fa = f(a),
      fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  });
  return out;
}

// the part of the perpendicular bisector of c1 and c2 that lies inside the axes
function bisector(c1, c2, lims) {
  const m = [(c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2],
    d = [-(c2[1] - c1[1]), c2[0] - c1[0]];
  let t0 = -1e9,
    t1 = 1e9;
  for (const k of [0, 1]) {
    if (Math.abs(d[k]) < 1e-12) continue;
    const a = (lims[k][0] - m[k]) / d[k],
      b = (lims[k][1] - m[k]) / d[k];
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return [t0, t1].map((t) => [m[0] + d[0] * t, m[1] + d[1] * t]);
}

/** Shade each center's half of the axes and draw the dashed boundary, in ax.under. Returns the new elements. */
export function regions(ax, cs, colors) {
  if (d2(cs[0], cs[1]) <= 1e-9) return [];
  const P = (p) => [ax.X(p[0]), ax.Y(p[1])];
  const out = [];
  [0, 1].forEach((k) => {
    const v = halfBox(cs[k], cs[1 - k], ax.xlim, ax.ylim);
    if (v.length >= 3)
      out.push(svg('polygon', { points: v.map((p) => P(p).join(',')).join(' '), fill: colors[k], 'fill-opacity': 0.09 }, ax.under));
  });
  const [a, b] = bisector(cs[0], cs[1], [ax.xlim, ax.ylim]).map(P);
  out.push(svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: COL.grey, 'stroke-width': 1.2, 'stroke-dasharray': '5 3' }, ax.under));
  return out;
}

// ─────────────── animation ───────────────
/**
 * Runs animations that can all be stopped at once (Back, Next during a step, widget removal).
 * Every wait goes through run.wait(promise): after stop() it throws STOP, which ends the step.
 */
export const STOP = Symbol('stop');
export function animator(root) {
  let token = 0;
  const live = new Set();
  const A = {
    busy: false,
    stop() {
      token++;
      live.forEach((a) => a.cancel());
      live.clear();
      root.querySelectorAll('.fly').forEach((f) => f.remove());
      root.querySelectorAll('.fly-src').forEach((f) => f.classList.remove('fly-src'));
      A.busy = false;
    },
    /** Start a sequence; `body(run)` awaits run.* calls. Resolves when done or stopped. */
    async play(body) {
      A.stop();
      const my = token;
      const check = () => {
        if (my !== token) throw STOP;
      };
      const run = {
        anim(node, frames, ms, opts = {}) {
          const a = node.animate(frames, { duration: ms, easing: 'ease-in-out', fill: 'forwards', ...opts });
          live.add(a);
          return a.finished.then(
            () => {
              live.delete(a);
              check();
            },
            () => {
              throw STOP;
            },
          );
        },
        fadeIn: (node, ms = 400) => run.anim(node, [{ opacity: 0 }, { opacity: 1 }], ms),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)).then(check),
        fly: (src, dst, ms) => fly(root, src, dst, ms, run),
        check,
      };
      A.busy = true;
      try {
        await body(run);
      } catch (e) {
        if (e !== STOP) throw e;
        return false;
      } finally {
        if (my === token) A.busy = false;
      }
      return true;
    },
  };
  return A;
}

/**
 * A copy of `src` (a number in a table or formula) moves to where `dst` is, changing to dst's color,
 * then `dst` appears. Both are elements inside `root` (dst is laid out but hidden: .slot-wait).
 */
function fly(root, src, dst, ms = 700, run) {
  const rr = root.getBoundingClientRect(),
    a = src.getBoundingClientRect(),
    b = dst.getBoundingClientRect();
  const copy = document.createElement('span');
  copy.className = src.closest('.katex') ? 'katex fly' : 'fly'; // .katex: KaTeX's CSS rules apply to the copy too
  copy.style.fontSize = getComputedStyle(src).fontSize;
  copy.appendChild(src.cloneNode(true));
  root.appendChild(copy);
  src.classList.add('fly-src');
  const from = getComputedStyle(src).color,
    to = getComputedStyle(dst).color;
  const t0 = `translate(${a.left - rr.left}px, ${a.top - rr.top}px)`,
    t1 = `translate(${b.left - rr.left}px, ${b.top - rr.top}px)`;
  return run
    .anim(copy, [{ transform: t0, color: from }, { transform: t1, color: to }], ms)
    .then(() => {
      dst.classList.remove('slot-wait');
      src.classList.remove('fly-src');
      copy.remove();
    });
}
