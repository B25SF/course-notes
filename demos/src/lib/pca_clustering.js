// The 05-pca-clustering topic page of data100-viz, made mountable inside an anywidget.
//
// Most of this file is copied from data100-viz/05-pca-clustering/src/main.js (each block says which
// lines). The original is one page: its state lives in module-level variables and it finds its
// elements with document.getElementById. Here the same code sits inside mount(el, ...), so every
// widget instance gets its own scene and state, and every lookup goes through $(id) = el.querySelector.
// Lines changed for the port are marked "PORT:".
import {
  Scene,
  Dot,
  MathTex,
  Line,
  DashedLine,
  Square,
  Polygon,
  Create,
  FadeIn,
  FadeOut,
  Indicate,
  Flash,
  Write,
} from 'manim-web';
// PORT: KaTeX from jsDelivr (an https import stays external), so the widgets on a page share one copy
import renderMathInElement from 'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/contrib/auto-render.mjs';
import { loadMathJax } from './mathjax.js';
import { shellHtml, loadKatexCss } from './shell.js';

/**
 * Mount one tab of the topic page into `el` (a div inside the widget's shadow root).
 * `pick(sections)` chooses the tab: a function, because the tab objects are created per instance.
 * Returns a cleanup function.
 */
export function mount(el, pick, { title = '' } = {}) {
  // PORT: the page's HTML and CSS, built inside the widget instead of index.html
  el.innerHTML = shellHtml(title);
  loadKatexCss(el);
  const $ = (id) => el.querySelector('#' + id);
  let dead = false; // PORT: set by cleanup, so a step still playing then doesn't report errors
  // PORT: from shared/stage-fit.js, per instance: scale the HTML over the canvas with the canvas
  const stageFit = new ResizeObserver(() => {
    $('stage').style.setProperty('--fit', $('stage').clientWidth / 1140);
  });
  stageFit.observe($('stage'));
  // ── copied from 05-pca-clustering/src/main.js lines 25-55 (palette, data) ──
  // ════════════════════════════ palette ════════════════════════════
  const C = {
    white: '#FFFFFF',
    grey: '#888888',
    dim: '#3d3d3d',
    grid: '#29ABCA',
    blue: '#58C4DD',
    red: '#FC6255',
    yellow: '#FFFF00',
    green: '#83C167',
    gold: '#F0AC5F',
    purple: '#9A72AC',
    teal: '#5CD0B3',
    pink: '#D147BD',
  };
  const CL_COL = [C.blue, C.red];

  // ════════════════════════════ data ════════════════════════════
  const PTS = { A: [7, 9], B: [4, 4], C: [0, 3], D: [9, 9], E: [3, 4], F: [5, 5] };
  const NAMES = Object.keys(PTS);
  // K-Means playground: two pairs on a wide rectangle, so different starts give different stable clusterings
  const KP_PTS = { A: [2, 4], B: [2, 6], C: [8, 4], D: [8, 6] };
  const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  const fmt = (x, k = 2) => (Math.round(x * 10 ** k) / 10 ** k).toString();
  const sqTex = (n) => (Number.isInteger(Math.sqrt(n)) ? `${Math.sqrt(n)}` : `\\sqrt{${n}}`);
  const sqHtml = (n) => (Number.isInteger(Math.sqrt(n)) ? `${Math.sqrt(n)}` : `√${n} ≈ ${fmt(Math.sqrt(n))}`);
  const mean = (ns, pts = PTS) => [
    ns.reduce((s, n) => s + pts[n][0], 0) / ns.length,
    ns.reduce((s, n) => s + pts[n][1], 0) / ns.length,
  ];

  // ── copied from 05-pca-clustering/src/main.js lines 56-68 (scene) ──
  // ════════════════════════════ scene ════════════════════════════
  const host = $('stage'); // PORT: was document.getElementById
  const scene = new Scene(host, { width: 1120, height: 640, backgroundColor: '#000000' });
  const canvas = host.querySelector('canvas');
  const LO = -0.5,
    HI = 10.5;
  // plot transform (changes per section)
  let PT = { ox: -6.54, oy: -3.64, s: 0.68, label: 28, tick: 18 };
  const X = (x) => PT.ox + (x - LO) * PT.s;
  const Y = (y) => PT.oy + (y - LO) * PT.s;
  const W = (p) => [X(p[0]), Y(p[1]), 0];
  const LAYOUT_BIG = { ox: -6.54, oy: -3.64, s: 0.68, label: 28, tick: 18 };
  const LAYOUT_SMALL = { ox: -6.55, oy: -0.95, s: 0.39, label: 22, tick: 14 };
  // ── copied from 05-pca-clustering/src/main.js lines 70-146 (animation helpers, TeX, row) ──
  // ════════════════════════════ animation helpers ════════════════════════════
  let FAST = false;
  const SPEED = 0.75;
  let SLOW = 1; // per-section slow-down (Initialization plays at 50% speed)
  const T = (s) => (FAST ? 0.001 : s * SPEED * SLOW);
  async function play(...a) {
    a = a.flat(Infinity).filter(Boolean);
    if (!a.length) return;
    if (FAST || a.some((x) => x.__add || x.__remove)) {
      for (const an of a) {
        if (an.__add) scene.add(an.__add);
        else if (an.__remove) scene.remove(an.__remove);
      }
      a = a.filter((x) => !x.__add && !x.__remove);
      if (FAST || !a.length) return;
    }
    await scene.play(...a);
  }
  async function pause(s) {
    if (!FAST) await scene.wait(s * SPEED * SLOW);
  }
  // In FAST mode no Animation object is built at all (constructing one can already alter the mobject);
  // play() just adds / removes the object.
  const fadeIn = (m, s = 0.5) => (FAST ? { __add: m } : new FadeIn(m, { duration: T(s) }));
  const fadeOut = (m, s = 0.4) => (FAST ? { __remove: m } : new FadeOut(m, { duration: T(s) }));
  const create = (m, s = 0.6) => (FAST ? { __add: m } : new Create(m, { duration: T(s) }));
  const write = (m, s = 0.6) => (FAST ? { __add: m } : new Write(m, { duration: T(s) }));
  // in FAST mode apply the change directly instead of animating it
  const moveTo = (m, p, s = 0.8) => (FAST ? (m.moveTo(p), null) : m.animate.moveTo(p).withDuration(T(s)));
  const recolor = (m, c, s = 0.4) => (FAST ? (m.setColor(c), null) : m.animate.setColor(c).withDuration(T(s)));
  const indicate = (m, c = C.yellow) => (FAST ? null : new Indicate(m, { duration: T(0.6), color: c }));

  // manim-web's TeX renderer chokes on raw < and >, so always use \lt / \gt
  const safeTex = (l) => l.replace(/</g, '\\lt ').replace(/>/g, '\\gt ');
  const tex = (latex, p, { size = 30, color = C.white } = {}) => {
    const t = new MathTex({ latex: safeTex(latex), fontSize: size, color });
    t.moveTo(p);
    return t;
  };
  const line = (a, b, color = C.grey, w = 2) => new Line({ start: a, end: b, color, strokeWidth: w });
  const dline = (a, b, color = C.grey, w = 2) =>
    new DashedLine({ start: a, end: b, color, strokeWidth: w, dashLength: 0.12 });

  // Lay out a row of separately-animatable TeX pieces, left-aligned at x.
  // pieces: string | {t, c}. Returns the array of MathTex pieces (not yet added to the scene).
  async function row(pieces, x, y, { size = 24, color = C.white, gap = 0.07, maxW = 99, align = 'left' } = {}) {
    const ms = pieces.map((p) => {
      const o = typeof p === 'string' ? { t: p } : p;
      const m = new MathTex({ latex: safeTex(o.t), fontSize: size, color: o.c || color });
      m._key = o.k;
      return m;
    });
    await Promise.all(ms.map((m) => m.waitForRender()));
    // getWidth() can come back NaN for some glyph runs; fall back to an estimate rather than poisoning the layout
    let ws = ms.map((m) => {
      const w = m.getWidth();
      return Number.isFinite(w) && w > 0
        ? w
        : Math.max(0.15, (m.getLatex().replace(/\\[a-z]+|[{}^_\s]/g, '').length * 0.15 * size) / 28);
    });
    let total = ws.reduce((s, w) => s + w, 0) + gap * (ms.length - 1);
    if (total > maxW) {
      const f = maxW / total;
      ms.forEach((m) => m.scale(f));
      ws = ws.map((w) => w * f);
      total = maxW;
    }
    let cx = align === 'center' ? x - total / 2 : x;
    // commas sit on the baseline, so nudge them down instead of centering them
    ms.forEach((m, i) => {
      const comma = m.getLatex && m.getLatex().trim() === ',';
      m.moveTo([cx + ws[i] / 2, y - (comma ? (0.1 * size) / 28 : 0), 0]);
      cx += ws[i] + gap;
    });
    ms.byKey = (k) => ms.find((m) => m._key === k);
    return ms;
  }
  // ── copied from 05-pca-clustering/src/main.js lines 159-161 (texL) ──
  async function texL(latex, x, y, o = {}) {
    return (await row([latex], x, y, o))[0];
  }
  // ── copied from 05-pca-clustering/src/main.js lines 163-193 (flights) ──
  // A copy of `src` flies to `dst`'s spot, then `dst` appears.
  function flyAnims(pairs, s = 0.8) {
    if (FAST) {
      pairs.forEach(([, d]) => scene.add(d));
      return { anims: [], done: () => {} };
    }
    const copies = pairs.map(([src, dst]) => {
      const c = src.copy();
      scene.add(c);
      return [c, dst];
    });
    return {
      anims: copies.map(([c, d]) =>
        c.animate
          .moveTo(d.getCenter())
          .setColor(d._color || d.color || C.white)
          .withDuration(T(s)),
      ),
      done: () => {
        copies.forEach(([c, d]) => {
          scene.remove(c);
          scene.add(d);
        });
      },
    };
  }
  async function fly(pairs, s = 0.8, extra = []) {
    const f = flyAnims(pairs, s);
    await play(f.anims, extra);
    f.done();
  }
  // ── copied from 05-pca-clustering/src/main.js lines 195-229 (state) ──
  // ════════════════════════════ state ════════════════════════════
  let S;
  let hoverItems = [];
  const setHover = (items) => {
    hoverItems = items;
  };
  function resetState(layout = LAYOUT_BIG) {
    scene.clear();
    PT = layout;
    S = { pts: {}, centers: null, regions: null, bisector: null, work: [], draggables: null, redraw: null };
    setHover([]);
    live(null);
    hud(null);
  }
  function front(...extra) {
    const ms = [];
    if (S.bisector) ms.push(S.bisector);
    for (const n of NAMES) if (S.pts[n]) ms.push(S.pts[n].dot, S.pts[n].label);
    if (S.centers) for (const c of S.centers) ms.push(c.shape, c.label);
    ms.push(...extra);
    for (const m of ms) {
      scene.remove(m);
      scene.add(m);
    }
  }
  async function clearWork() {
    if (S.work.length) await play(S.work.map((m) => fadeOut(m, 0.35)));
    S.work.forEach((m) => scene.remove(m));
    S.work = [];
  }
  const keep = (...ms) => {
    const f = ms.flat();
    S.work.push(...f);
    return ms.length === 1 && Array.isArray(ms[0]) ? ms[0] : f;
  };
  // ── copied from 05-pca-clustering/src/main.js lines 231-279 (plane + points) ──
  // ════════════════════════════ plane + points ════════════════════════════
  function buildAxes() {
    const items = [];
    for (let i = 0; i <= 10; i++) {
      const g1 = line([X(i), Y(LO), 0], [X(i), Y(HI), 0], C.grid, 1);
      g1.setStrokeOpacity(0.3);
      const g2 = line([X(LO), Y(i), 0], [X(HI), Y(i), 0], C.grid, 1);
      g2.setStrokeOpacity(0.3);
      items.push(g1, g2);
      if (i % 2 === 0) {
        items.push(tex(String(i), [X(i), Y(LO) - 0.22, 0], { size: PT.tick }));
        items.push(tex(String(i), [X(LO) - 0.22, Y(i), 0], { size: PT.tick }));
      }
    }
    items.push(
      line([X(LO), Y(LO), 0], [X(HI), Y(LO), 0], C.white, 2),
      line([X(LO), Y(LO), 0], [X(LO), Y(HI), 0], C.white, 2),
    );
    return items;
  }
  const LOFF = { E: [-0.3, 0.24], B: [0.3, 0.24], C: [0.3, 0.24], F: [0.3, 0.24], A: [-0.3, 0.26], D: [0.3, 0.26] };
  async function showPlot(animate = true, pts = PTS) {
    const ax = buildAxes();
    if (animate && !FAST) await play(ax.map((m) => create(m, 0.7)));
    else scene.add(...ax);
    const anims = [];
    for (const n of Object.keys(pts)) {
      const dot = new Dot({ point: W(pts[n]), radius: PT.s > 0.5 ? 0.1 : 0.08, color: C.white });
      const label = tex(n, labelPos2(n, pts[n]), { size: PT.label });
      S.pts[n] = { dot, label };
      anims.push(fadeIn(dot, 0.4), fadeIn(label, 0.4));
    }
    await play(anims);
  }
  const colorPoint = (n, c, s = 0.4) => [recolor(S.pts[n].dot, c, s), recolor(S.pts[n].label, c, s)];
  function distHover(extra) {
    setHover(
      NAMES.map((n) => ({
        w: W(PTS[n]),
        html: () =>
          `<b>${n}</b> = (${PTS[n]})${extra ? extra(n) : ''}<table class="tt-tab">` +
          NAMES.filter((m) => m !== n)
            .map((m) => `<tr><td>→ ${m}</td><td>${sqHtml(d2(PTS[n], PTS[m]))}</td></tr>`)
            .join('') +
          '</table>',
      })),
    );
  }

  // ── copied from 05-pca-clustering/src/main.js lines 280-401 (K-Means helpers) ──
  // ════════════════════════════ K-Means ════════════════════════════
  const cLabelPos = (p) => [X(p[0]) + 0.42, Y(p[1]) - 0.32, 0];
  function makeCenter(p, color, name) {
    const shape = new Square({ sideLength: 0.3, color, fillOpacity: 1, strokeWidth: 3 });
    shape.rotate(Math.PI / 4);
    shape.moveTo(W(p));
    return { shape, label: tex(name, cLabelPos(p), { size: 26, color }), p: [...p], color };
  }
  function halfBox(c1, c2) {
    const poly = [
      [LO, LO],
      [HI, LO],
      [HI, HI],
      [LO, HI],
    ];
    const f = (p) => d2(p, c2) - d2(p, c1);
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        fa = f(a),
        fb = f(b);
      if (fa >= 0) out.push(a);
      if (fa >= 0 !== fb >= 0) {
        const t = fa / (fa - fb);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    return out;
  }
  function bisectorSeg(c1, c2) {
    const m = [(c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2],
      d = [-(c2[1] - c1[1]), c2[0] - c1[0]];
    let t0 = -1e9,
      t1 = 1e9;
    for (const k of [0, 1]) {
      if (Math.abs(d[k]) < 1e-12) continue;
      const a = (LO - m[k]) / d[k],
        b = (HI - m[k]) / d[k];
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    }
    return [
      [m[0] + d[0] * t0, m[1] + d[1] * t0],
      [m[0] + d[0] * t1, m[1] + d[1] * t1],
    ];
  }
  function makeRegions(cs) {
    return [0, 1]
      .map((k) => {
        const v = halfBox(cs[k], cs[1 - k]);
        return v.length < 3
          ? null
          : new Polygon({ vertices: v.map((p) => W(p)), color: CL_COL[k], fillOpacity: 0.15, strokeWidth: 0 });
      })
      .filter(Boolean);
  }
  const makeBisector = (cs) => {
    const [a, b] = bisectorSeg(cs[0], cs[1]);
    return dline(W(a), W(b), C.white, 2);
  };
  function assign(cs, pts = PTS) {
    const o = {};
    for (const n of Object.keys(pts)) o[n] = d2(pts[n], cs[0]) <= d2(pts[n], cs[1]) ? 0 : 1;
    return o;
  }
  const groups = (a) => [0, 1].map((k) => Object.keys(a).filter((n) => a[n] === k));
  function kmeansHover(pts = PTS) {
    setHover(
      Object.keys(pts).map((n) => ({
        w: W(pts[n]),
        html: () => {
          let h = `<b>${n}</b> = (${pts[n]})`;
          if (S.centers) {
            const ds = S.centers.map((c) => d2(pts[n], c.p));
            h += ds
              .map(
                (d, i) =>
                  `<div style="color:${CL_COL[i]}">d²(${n}, c<sub>${i ? 'red' : 'blue'}</sub>) = ${fmt(d)}${d === Math.min(...ds) ? ' ✓' : ''}</div>`,
              )
              .join('');
          }
          return h;
        },
      })),
    );
  }
  // right-hand point table: rows "A = (7, 9)" whose numbers can fly
  const TAB_X = [1.45, 4.3],
    TAB_Y = [3.5, 2.95, 2.4];
  async function buildTable() {
    S.tab = {};
    const all = [];
    for (let i = 0; i < 6; i++) {
      const n = NAMES[i];
      const r = await row(
        [n, '=', '(', { t: String(PTS[n][0]), k: 'x' }, ',', { t: String(PTS[n][1]), k: 'y' }, ')'],
        TAB_X[Math.floor(i / 3)],
        TAB_Y[i % 3],
        { size: 28, gap: 0.06 },
      );
      S.tab[n] = r;
      all.push(...r);
    }
    return all;
  }
  const tabColor = (n, c, s = 0.4) => S.tab[n].map((m) => recolor(m, c, s));
  async function buildReadout(cs) {
    const r = [];
    for (let k = 0; k < 2; k++) {
      const [a, b] = cs[k].map((v) => fmt(v));
      r.push(
        await row(
          [k ? 'c_{\\text{red}}' : 'c_{\\text{blue}}', '=', '(', { t: a, k: 'x' }, ',', { t: b, k: 'y' }, ')'],
          TAB_X[k],
          1.7,
          { size: 28, color: CL_COL[k], gap: 0.06 },
        ),
      );
    }
    return r;
  }
  // ── copied from 05-pca-clustering/src/main.js lines 1439-1463 (live HTML overlay) ──
  // ════════════════════════════ shared: live HTML overlay + generic dragging ════════════════════════════
  const liveEl = $('live'); // PORT: was document.getElementById
  function live(html, box = { left: '59%', top: '3%', width: '39%' }) {
    if (!liveEl) return;
    if (html == null) {
      liveEl.style.display = 'none';
      liveEl.innerHTML = '';
      return;
    }
    Object.assign(liveEl.style, {
      display: 'block',
      left: box.left,
      top: box.top,
      width: box.width,
      right: 'auto',
      bottom: 'auto',
    });
    liveEl.innerHTML = html;
    try {
      renderMathInElement(liveEl, KOPTS);
    } catch (e) {
      /* ignore */
    }
  }

  // ── copied from 05-pca-clustering/src/main.js lines 1464-1678 (Hierarchical playground) ──
  // ════════════════════════════ Hierarchical playground ════════════════════════════
  const HP_COLORS = [C.green, C.purple, C.gold, C.blue, C.red, C.teal];
  function hacCompute(pts, linkage) {
    const names = Object.keys(pts);
    const dist = (a, b) => Math.sqrt(d2(pts[a], pts[b]));
    let clusters = names.map((n) => ({ id: n, members: [n], h: 0, kids: null }));
    const merges = [];
    const cd = (A, B) => {
      const ds = [];
      for (const a of A.members) for (const b of B.members) ds.push({ d: dist(a, b), a, b });
      ds.sort((x, y) => x.d - y.d);
      if (linkage === 'single') return { d: ds[0].d, via: ds[0] };
      if (linkage === 'complete') return { d: ds[ds.length - 1].d, via: ds[ds.length - 1] };
      return { d: ds.reduce((s, x) => s + x.d, 0) / ds.length, via: null };
    };
    while (clusters.length > 1) {
      let best = null;
      for (let i = 0; i < clusters.length; i++)
        for (let j = i + 1; j < clusters.length; j++) {
          const r = cd(clusters[i], clusters[j]);
          if (!best || r.d < best.d - 1e-12) best = { i, j, ...r };
        }
      const A = clusters[best.i],
        B = clusters[best.j];
      const M = { id: A.id + B.id, members: [...A.members, ...B.members], h: best.d, kids: [A, B], via: best.via };
      merges.push(M);
      clusters = clusters.filter((c) => c !== A && c !== B);
      clusters.push(M);
    }
    const root = clusters[0];
    const order = [];
    const walk = (c) => {
      if (!c.kids) order.push(c.id);
      else c.kids.forEach(walk);
    };
    walk(root);
    return { merges, root, order };
  }
  function hpRedraw() {
    const st = S.hp;
    const { merges, root, order } = hacCompute(st.pts, st.linkage);
    // scatter
    for (const n of NAMES) {
      S.pts[n].dot.moveTo(W(st.pts[n]));
      S.pts[n].label.moveTo(labelPos2(n, st.pts[n]));
    }
    // dendrogram geometry
    if (st.lines) scene.remove(...st.lines);
    st.lines = [];
    const maxH = Math.max(...merges.map((m) => m.h), 1e-6);
    const hs = maxH <= 5.3 ? 1 : 5.3 / maxH;
    if (hs !== st.hs || !st.ticks) {
      if (st.ticks) scene.remove(...st.ticks);
      st.hs = hs;
      const step = hs < 0.5 ? 4 : hs < 1 ? 2 : 1;
      st.ticks = [];
      for (let h = 0; -2.25 + h * hs <= 3.4; h += step)
        st.ticks.push(
          line([2.93, -2.25 + h * hs, 0], [3.07, -2.25 + h * hs, 0], C.white, 2),
          tex(String(h), [2.72, -2.25 + h * hs, 0], { size: 16 }),
        );
      scene.add(...st.ticks);
    }
    const H = (h) => -2.25 + h * st.hs;
    const xs = {};
    order.forEach((n, i) => {
      xs[n] = 3.45 + i * 0.64;
      S.leaves[n].moveTo([xs[n], -2.5, 0]);
    });
    // clusters at the cut
    const groupsAtCut = [];
    const collect = (c) => {
      if (c.h <= st.cut + 1e-9 || !c.kids) groupsAtCut.push(c);
      else c.kids.forEach(collect);
    };
    collect(root);
    const colOf = {};
    groupsAtCut.forEach((g, k) =>
      g.members.forEach((n) => {
        colOf[n] = HP_COLORS[k % HP_COLORS.length];
      }),
    );
    const pos = {};
    const place = (c) => {
      if (!c.kids) {
        pos[c.id] = { x: xs[c.id], h: 0 };
        return;
      }
      c.kids.forEach(place);
      const [a, b] = c.kids.map((k) => pos[k.id]);
      const inside = c.h <= st.cut + 1e-9;
      const col = inside ? colOf[c.members[0]] : C.grey;
      st.lines.push(
        line([a.x, H(a.h), 0], [a.x, H(c.h), 0], col, 3),
        line([b.x, H(b.h), 0], [b.x, H(c.h), 0], col, 3),
        line([a.x, H(c.h), 0], [b.x, H(c.h), 0], col, 3),
      );
      pos[c.id] = { x: (a.x + b.x) / 2, h: c.h };
    };
    place(root);
    // linkage edges in the scatter for merges below the cut (single/complete have a realising pair)
    for (const m of merges)
      if (m.via && m.h <= st.cut + 1e-9)
        st.lines.push(line(W(st.pts[m.via.a]), W(st.pts[m.via.b]), colOf[m.members[0]], 2.5));
    // cut line
    const cy = H(st.cut);
    st.lines.push(dline([3.0, cy, 0], [7.0, cy, 0], C.yellow, 2));
    scene.add(...st.lines);
    for (const n of NAMES) {
      S.pts[n].dot.setColor(colOf[n]);
      S.pts[n].label.setColor(colOf[n]);
      S.leaves[n].setColor(colOf[n]);
    }
    front(...Object.values(S.leaves));
    scene.render();
    // merge table: where every merge height comes from
    const disp2 = (ms) => (ms.length === 1 ? ms[0] : `\\{${ms.slice().sort().join(',')}\\}`);
    const rule = { single: '\\min', complete: '\\max', average: '\\text{avg}' }[st.linkage];
    const rows = merges
      .map((m, i) => {
        const [A, B] = m.kids;
        const via = m.via ? `$d(${m.via.a},${m.via.b})$` : `avg of ${A.members.length * B.members.length} pairs`;
        const below = m.h <= st.cut + 1e-9;
        return `<tr class="${below ? '' : 'above'}"><td>${i + 1}</td><td>$${disp2(A.members)} + ${disp2(B.members)}$</td><td>${via}</td><td><b>${fmt(m.h)}</b></td><td>${NAMES.length - i - 1}</td></tr>`;
      })
      .join('');
    live(
      `<div class="lv-h">Each row joins the two closest clusters. Linkage distance $= ${rule}$ over all point pairs (${st.linkage} linkage).</div>
      <table class="lv-t"><tr><th>merge</th><th>clusters joined</th><th>computed from</th><th>linkage distance</th><th>clusters left</th></tr>${rows}</table>
      <div class="lv-h">cut at ${st.cut.toFixed(2)} → <b style="color:${C.yellow}">K = ${groupsAtCut.length}</b></div>`,
      { left: '35%', top: '6%', width: '33.5%' },
    );
    st.groups = groupsAtCut.length;
    setHover(
      NAMES.map((n) => ({
        w: W(st.pts[n]),
        html: () => `<b>${n}</b> = (${st.pts[n]})<br><span class="tt-sub">drag me</span>`,
      })),
    );
  }
  function labelPos2(n, p) {
    const k = PT.s / 0.68;
    return [X(p[0]) + LOFF[n][0] * k, Y(p[1]) + LOFF[n][1] * k, 0];
  }
  // a dragged point, in data coordinates, kept on the plot and snapped to the 0.5 grid
  const toGrid = (wx, wy) =>
    [Math.min(HI, Math.max(LO, (wx - PT.ox) / PT.s + LO)), Math.min(HI, Math.max(LO, (wy - PT.oy) / PT.s + LO))].map(
      (v) => Math.round(v * 2) / 2,
    );

  const HIER_PLAY = {
    id: 'hier-playground',
    name: 'Hierarchical playground',
    group: 'Clustering',
    steps: [
      {
        cap: 'Drag the points, switch the linkage, move the cut.',
        controls: `<div class="ctl">
        <label>linkage <select id="hp-link"><option value="single">single</option><option value="complete">complete</option><option value="average">average</option></select></label>
        <label>cut height <input id="hp-cut" type="range" min="0" max="12" step="0.01" value="2.5"><span id="hp-cutv">2.50</span></label>
        <button id="hp-reset">Reset points</button></div>`,
        run: async () => {
          resetState(LAYOUT_SMALL);
          await showPlot(!FAST);
          const x0 = 3.0,
            dax = [
              line([x0, -2.25, 0], [x0, 3.4, 0], C.white, 2),
              tex('\\text{dendrogram}', [3.0, 3.7, 0], { size: 22, color: C.grey }),
            ];
          scene.add(...dax);
          S.leaves = {};
          NAMES.forEach((n) => {
            S.leaves[n] = tex(n, [0, 0, 0], { size: 22 });
            scene.add(S.leaves[n]);
          });
          S.hp = { pts: JSON.parse(JSON.stringify(PTS)), linkage: 'single', cut: 2.5, lines: null };
          S.redraw = hpRedraw;
          S.draggables = NAMES.map((n) => ({
            w: () => W(S.hp.pts[n]),
            move: (wx, wy) => {
              S.hp.pts[n] = toGrid(wx, wy);
              hpRedraw();
            },
          }));
          setHover(
            NAMES.map((n) => ({
              w: W(PTS[n]),
              html: () => `<b>${n}</b> = (${S.hp.pts[n]})<br><span class="tt-sub">drag me</span>`,
            })),
          );
          hpRedraw();
        },
        bind: () => {
          const link = $('hp-link'),
            cut = $('hp-cut'),
            cv = $('hp-cutv');
          link.value = S.hp.linkage;
          cut.value = S.hp.cut;
          link.onchange = () => {
            S.hp.linkage = link.value;
            hpRedraw();
          };
          cut.oninput = () => {
            S.hp.cut = +cut.value;
            cv.textContent = S.hp.cut.toFixed(2);
            hpRedraw();
          };
          $('hp-reset').onclick = () => {
            S.hp.pts = JSON.parse(JSON.stringify(PTS));
            hpRedraw();
          };
        },
      },
    ],
  };
  // ── copied from 05-pca-clustering/src/main.js lines 1702-1705 (f2) ──
  const f2 = (x) => {
    const s = (Math.round(x * 100) / 100).toString();
    return s === '-0' ? '0' : s;
  };
  // ── copied from 05-pca-clustering/src/main.js lines 1859-1878 (hud) ──
  // HTML labels pinned to canvas coordinates (cheap to update every frame, unlike TeX)
  const hudEl = $('hud'); // PORT: was document.getElementById
  const LIVE_BAR = { x0: 1.55, y: -2.15, w: 5.2, h: 0.42 };
  function hud(items) {
    if (!hudEl) return;
    hudEl.innerHTML = (items || [])
      .map((it) => {
        const left = ((it.x + 7) / 14) * 100,
          top = ((4 - it.y) / 8) * 100;
        const tx = it.align === 'r' ? '-100%' : it.align === 'c' ? '-50%' : '0';
        return `<div class="hud-i" style="left:${left}%;top:${top}%;transform:translate(${tx},-50%);${it.color ? `color:${it.color};` : ''}${it.size ? `font-size:${it.size}px;` : ''}">${it.html}</div>`;
      })
      .join('');
    try {
      renderMathInElement(hudEl, KOPTS);
    } catch (e) {
      /* ignore */
    }
  }

  // ── copied from 05-pca-clustering/src/main.js lines 3560-3667 (K-Means playground helpers) ──
  // ════════════════════════════ playground ════════════════════════════
  // Center labels for centers at cs: the first spot (lower right, upper right, lower left, ...) that stays
  // inside the plot and covers no point, point label or center. A label is moved inside the plot if none fits.
  const CL_SPOTS = [
    [0.42, -0.32],
    [0.42, 0.32],
    [-0.42, -0.32],
    [-0.42, 0.32],
    [0, -0.38],
    [0, 0.38],
  ];
  function centerLabelSpots(cs) {
    const box = (x, y, w, h) => [x - w, y - h, x + w, y + h];
    const overlap = (a, b) =>
      Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    // half width and height of a TeX label (getWidth can be NaN before it renders)
    const half = (m, pad) =>
      [m.getWidth(), m.getHeight()].map((v, i) => (Number.isFinite(v) && v > 0 ? v / 2 : [0.23, 0.1][i]) + pad);
    const plot = box((X(LO) + X(HI)) / 2, (Y(LO) + Y(HI)) / 2, (X(HI) - X(LO)) / 2, (Y(HI) - Y(LO)) / 2);
    const taken = [];
    for (const n of Object.keys(S.kp)) {
      const [x, y] = W(S.kp[n]),
        [lx, ly] = labelPos2(n, S.kp[n]);
      taken.push(box(x, y, 0.1, 0.1), box(lx, ly, ...half(S.pts[n].label, 0.05)));
    }
    for (const p of cs) taken.push(box(X(p[0]), Y(p[1]), 0.21, 0.21));
    return S.centers.map((c, k) => {
      const [cx, cy] = W(cs[k]),
        [w, h] = half(c.label, 0);
      let best = null;
      for (const [dx, dy] of CL_SPOTS) {
        const b = box(cx + dx, cy + dy, w, h);
        const cost = taken.reduce((s, t) => s + overlap(b, t), 0) + 10 * (4 * w * h - overlap(b, plot));
        if (!best || cost < best.cost - 1e-9) best = { cost, x: cx + dx, y: cy + dy };
      }
      const x = Math.min(plot[2] - w, Math.max(plot[0] + w, best.x)),
        y = Math.min(plot[3] - h, Math.max(plot[1] + h, best.y));
      taken.push(box(x, y, w, h));
      return [x, y, 0];
    });
  }
  function sandboxRedraw() {
    if (!S || !S.centers) return;
    const cs = S.centers.map((c) => c.p),
      a = assign(cs, S.kp);
    for (const n of Object.keys(S.kp)) {
      S.pts[n].dot.setColor(CL_COL[a[n]]);
      S.pts[n].label.setColor(CL_COL[a[n]]);
    }
    const spots = centerLabelSpots(cs);
    S.centers.forEach((c, k) => c.label.moveTo(spots[k]));
    if (S.regions) scene.remove(...S.regions);
    if (S.bisector) scene.remove(S.bisector);
    S.regions = null;
    S.bisector = null;
    if (d2(cs[0], cs[1]) > 1e-9) {
      S.regions = makeRegions(cs);
      S.bisector = makeBisector(cs);
      scene.add(...S.regions);
    }
    front();
    scene.render();
    const g = groups(a);
    // inertia: each point's squared distance to its own center, summed
    const ds = Object.keys(a).map((n) => ({ d: d2(S.kp[n], cs[a[n]]), c: CL_COL[a[n]] }));
    const info = $('sbinfo'); // PORT: was document.getElementById
    const avg = (ns) =>
      ns.length
        ? `(${mean(ns, S.kp)
            .map((v) => fmt(v))
            .join(', ')})`
        : '—';
    if (info)
      info.innerHTML = `<span style="color:${C.blue}">c<sub>blue</sub> = (${cs[0].map((v) => fmt(v)).join(', ')}): {${g[0].join(', ') || '∅'}}, avg ${avg(g[0])}</span><br><span style="color:${C.red}">c<sub>red</sub> = (${cs[1].map((v) => fmt(v)).join(', ')}): {${g[1].join(', ') || '∅'}}, avg ${avg(g[1])}</span><br>inertia = Σ d²(point, its center) = ${ds
        .map((x) => `<span style="color:${x.c}">${fmt(x.d)}</span>`)
        .join(' + ')} = <b>${fmt(ds.reduce((s, x) => s + x.d, 0))}</b>`;
    kmeansHover(S.kp);
  }
  async function sandboxIter() {
    if (!S.sandbox || busy) return;
    busy = true;
    try {
      const cs = S.centers.map((c) => c.p),
        g = groups(assign(cs, S.kp));
      const nc = g.map((ns, k) => (ns.length ? mean(ns, S.kp) : cs[k]));
      if (!nc.some((p, k) => d2(p, cs[k]) > 1e-12)) {
        setStatus('converged ✓');
        return;
      }
      if (S.regions) scene.remove(...S.regions);
      if (S.bisector) scene.remove(S.bisector);
      S.regions = null;
      S.bisector = null;
      const spots = centerLabelSpots(nc);
      await play(S.centers.flatMap((c, k) => [moveTo(c.shape, W(nc[k]), 0.8), moveTo(c.label, spots[k], 0.8)]));
      if (dead) return; // PORT: the widget was removed during the move
      S.centers.forEach((c, k) => {
        c.p = nc[k];
      });
      sandboxRedraw();
      setStatus('');
    } finally {
      busy = false;
    }
  }
  function setStatus(t) {
    const st = $('sbstatus'); // PORT: was document.getElementById, and named el
    if (st) st.textContent = t;
  }
  // ── copied from 05-pca-clustering/src/main.js lines 3669-3750 (pointer) ──
  // ════════════════════════════ pointer ════════════════════════════
  const tip = $('tip'); // PORT: was document.getElementById
  function worldFromEvent(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * 14 - 7, y: 4 - ((ev.clientY - r.top) / r.height) * 8, r };
  }
  const nearCenter = (p) =>
    S && S.sandbox && S.centers && S.centers.find((c) => Math.hypot(W(c.p)[0] - p.x, W(c.p)[1] - p.y) < 0.4);
  let drag = null,
    gdrag = null;
  const nearDraggable = (p) =>
    S &&
    S.draggables &&
    S.draggables.find((d) => {
      const w = d.w();
      return Math.hypot(w[0] - p.x, w[1] - p.y) < 0.35;
    });
  host.addEventListener('pointermove', (ev) => {
    const p = worldFromEvent(ev);
    if (gdrag) {
      gdrag.move(p.x, p.y);
      tip.style.display = 'none';
      return;
    }
    if (drag) {
      drag.p = [
        Math.min(HI, Math.max(LO, (p.x - PT.ox) / PT.s + LO)),
        Math.min(HI, Math.max(LO, (p.y - PT.oy) / PT.s + LO)),
      ];
      drag.shape.moveTo(W(drag.p));
      sandboxRedraw();
      setStatus('');
      tip.style.display = 'none';
      return;
    }
    const over = nearCenter(p) || nearDraggable(p);
    host.style.cursor = over ? 'grab' : 'default';
    let best = null,
      bd = 0.3;
    for (const it of hoverItems) {
      const d = Math.hypot(it.w[0] - p.x, it.w[1] - p.y);
      if (d < bd) {
        bd = d;
        best = it;
      }
    }
    if (best && !over) {
      tip.innerHTML = best.html();
      tip.style.display = 'block';
      const hr = host.getBoundingClientRect();
      const px = p.r.left - hr.left + ((best.w[0] + 7) / 14) * p.r.width,
        py = p.r.top - hr.top + ((4 - best.w[1]) / 8) * p.r.height;
      tip.style.left = Math.min(px + 16, hr.width - tip.offsetWidth - 8) + 'px';
      tip.style.top = Math.max(4, py - tip.offsetHeight / 2) + 'px';
    } else tip.style.display = 'none';
  });
  host.addEventListener('pointerleave', () => {
    tip.style.display = 'none';
  });
  host.addEventListener('pointerdown', (ev) => {
    if (busy) return;
    const wp = worldFromEvent(ev);
    const c = nearCenter(wp);
    if (c) {
      drag = c;
      host.setPointerCapture(ev.pointerId);
      host.style.cursor = 'grabbing';
      ev.preventDefault();
      return;
    }
    const g = nearDraggable(wp);
    if (g) {
      gdrag = g;
      host.setPointerCapture(ev.pointerId);
      host.style.cursor = 'grabbing';
      ev.preventDefault();
    }
  });
  host.addEventListener('pointerup', () => {
    drag = null;
    gdrag = null;
  });
  // ── copied from 05-pca-clustering/src/main.js lines 3752-3955 (navigation) ──
  // ════════════════════════════ navigation ════════════════════════════
  // PORT: $ is defined at the top of mount(), scoped to el
  const KOPTS = { delimiters: [{ left: '$', right: '$', display: false }], throwOnError: false };
  let sec = 0,
    cur = -1,
    busy = false,
    pending = null;
  const snap = $('snap');

  // Freeze the current frame on top of the canvas, so silent rebuilds are never seen.
  async function settle() {
    // give TeX a moment to finish typesetting, but never wait forever
    const all = Promise.all(
      Array.from(scene.mobjects || [])
        .filter((m) => m instanceof MathTex)
        .map((m) => m.waitForRender().catch(() => {})),
    );
    await Promise.race([all, new Promise((r) => setTimeout(r, 800))]);
  }
  async function freeze() {
    try {
      scene.render();
      snap.src = canvas.toDataURL();
      await snap.decode();
      snap.style.transition = 'none';
      snap.style.opacity = '1';
      snap.style.visibility = 'visible';
    } catch (e) {
      /* ignore */
    }
  }
  function thaw(ms = 320) {
    scene.render();
    requestAnimationFrame(() => {
      snap.style.transition = `opacity ${ms}ms ease`;
      snap.style.opacity = '0';
      setTimeout(() => {
        snap.style.visibility = 'hidden';
      }, ms + 30);
    });
  }

  function renderChrome() {
    const steps = SECTIONS[sec].steps,
      s = steps[cur];
    // PORT: no tab bar; one tab per widget
    $('cap').innerHTML = s.cap;
    $('sub').innerHTML = s.sub || '';
    $('ans').innerHTML = s.ans || '';
    $('ans').style.display = s.ans ? '' : 'none';
    $('sbx').style.display = s.sandbox ? '' : 'none';
    $('kick').style.display = s.sandbox ? 'none' : ''; // the playground has no chapter line; this keeps it within one screen
    $('ctl').innerHTML = s.controls || '';
    for (const id of ['cap', 'sub', 'ans']) renderMathInElement($(id), KOPTS);
    $('prev').disabled = cur <= 0;
    $('next').disabled = cur >= steps.length - 1;
    const dot = (k) =>
      `<button data-k="${k}" class="${k === cur ? 'on' : k < cur ? 'done' : ''}" title="step ${k + 1}"></button>`;
    if (steps[0].chapter) {
      const groups = [];
      steps.forEach((st, k) => {
        const g = groups[groups.length - 1];
        if (!g || g.name !== st.chapter) groups.push({ name: st.chapter, ks: [k] });
        else g.ks.push(k);
      });
      $('dots').innerHTML = groups
        .map(
          (g) =>
            `<span class="chap${g.ks.includes(cur) ? ' cur' : ''}"><span class="chap-dots">${g.ks.map(dot).join('')}</span><span class="chap-name">${g.name}</span></span>`,
        )
        .join('');
      $('kick').textContent = `Chapter ${s.chapterNo} of ${s.chapters} · ${s.chapter}`;
    } else {
      $('dots').innerHTML = steps.map((_, k) => dot(k)).join('');
      $('kick').textContent = '';
    }
    el.querySelectorAll('#dots button').forEach((b) => { // PORT: was document.querySelectorAll
      b.onclick = () => goTo(sec, +b.dataset.k, true);
    });
    $('count').textContent = steps.length > 1 ? `${cur + 1} / ${steps.length}` : '';
    // PORT: no #tab/step URL hash (nav.sync)
    const cb = $('capbox');
    cb.classList.remove('in');
    void cb.offsetWidth;
    cb.classList.add('in');
  }
  async function goTo(si, i, instant) {
    const steps = SECTIONS[si].steps;
    if (i < 0 || i >= steps.length) return;
    if (busy) {
      pending = [si, i, instant];
      FAST = true;
      return;
    }
    busy = true;
    tip.style.display = 'none';
    try {
      if (si === sec && i === cur + 1 && !instant) {
        cur = i;
        renderChrome();
        await STEP(si, i).run();
      } else {
        // silent rebuild behind a frozen frame, then crossfade
        await freeze();
        sec = si;
        cur = i;
        renderChrome();
        FAST = true;
        scene._autoRender = false; // one render at the end instead of one per added object
        try {
          for (let k = 0; k <= i; k++) {
            await STEP(si, k).run();
          }
        } finally {
          scene._autoRender = true;
        }
        FAST = false;
        await settle();
        thaw();
      }
    } catch (e) {
      if (dead) return; // PORT
      console.error(e);
      el.__err = String((e && e.stack) || e); // PORT: was window.__err
      thaw(0);
    } finally {
      FAST = false;
      busy = false;
      if (dead) return; // PORT: the widget was removed while the step ran
      if (S && S.sandbox) sandboxRedraw();
      if (S && S.redraw) S.redraw();
      const st = STEP(sec, cur);
      if (st && st.bind)
        try {
          st.bind();
        } catch (e) {
          console.error(e);
        }
    }
    if (pending) {
      const [a, b, c] = pending;
      pending = null;
      if (a !== sec || b !== cur) goTo(a, b, c);
    }
  }
  const STEP = (si, i) => SECTIONS[si].steps[i];
  async function openSection(si) {
    if (busy) return;
    // fresh start of a section: freeze, clear, then play step 1 with animation
    busy = true;
    await freeze();
    sec = si;
    cur = 0;
    renderChrome();
    resetState();
    thaw(250);
    try {
      await STEP(si, 0).run();
    } catch (e) {
      if (dead) return; // PORT
      console.error(e);
      el.__err = String((e && e.stack) || e); // PORT: was window.__err
    }
    busy = false;
    if (dead) return; // PORT: the widget was removed while the step ran
    if (S && S.sandbox) sandboxRedraw();
    const st = STEP(si, 0);
    if (st.bind)
      try {
        st.bind();
      } catch (e) {
        console.error(e);
      }
  }

  // PORT: no tab bar (#tabs)
  $('next').onclick = () => (busy ? (FAST = true) : goTo(sec, cur + 1));
  $('prev').onclick = () => goTo(sec, cur - 1, true);
  $('replay').onclick = async () => {
    if (busy) return;
    if (cur === 0) return openSection(sec);
    const k = cur;
    await goTo(sec, k - 1, true);
    await goTo(sec, k);
  };
  $('sbiter').onclick = sandboxIter;
  $('sbreset').onclick = () => goTo(sec, 0, true);
  // PORT: keys go to the widget when it has focus, not the whole document (the book page scrolls with them)
  $('d100').addEventListener('keydown', (e) => {
    if (e.target.tagName === 'BUTTON' && e.key === ' ') return;
    if (['INPUT', 'SELECT'].includes(e.target.tagName)) return; // PORT: leave the playground controls their keys
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      $('next').click();
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      $('prev').click();
    }
  });
  // PORT: test hooks on the widget's element instead of window
  el.__goTo = goTo;
  el.__cur = () => [sec, cur];
  el.__busy = () => busy;
  el.__scene = scene;
  const KMEANS_FIRST_STEPS = {
    id: 'kmeans',
    steps: [
  // ── copied from 05-pca-clustering/src/main.js lines 692-794 (K-Means tab, steps 1-3) ──
        {
          cap: 'Six points, $K = 2$ clusters.',
          run: async () => {
            resetState();
            await showPlot();
            const t = await buildTable();
            await play(t.map((m) => fadeIn(m, 0.5)));
            await play(create(line([1.25, 1.25, 0], [6.85, 1.25, 0], C.dim, 1), 0.4));
            kmeansHover();
          },
        },
        {
          cap: 'Start the two centers at $(3, 3)$ and $(10, 10)$.',
          run: async () => {
            S.centers = [makeCenter([3, 3], C.blue, 'c_{\\text{blue}}'), makeCenter([10, 10], C.red, 'c_{\\text{red}}')];
            S.readout = await buildReadout([
              [3, 3],
              [10, 10],
            ]);
            await play(
              S.centers.flatMap((c) => [fadeIn(c.shape, 0.5), write(c.label, 0.5)]),
              S.readout.flat().map((m) => fadeIn(m, 0.5)),
            );
            if (!FAST) await play(S.centers.map((c) => new Flash(c.shape, { color: c.color, duration: 0.5 })));
            kmeansHover();
          },
        },
        {
          cap: '<b>Assign</b>: find whether B is closer to $c_{\\text{blue}}$ or $c_{\\text{red}}$.',
          run: async () => {
            const hdr = keep(await texL('d^2 = (x_1 - c_1)^2 + (x_2 - c_2)^2', 1.4, 0.8, { size: 26, color: C.grey }));
            await play(write(hdr[0], 0.6));
            const lines = [];
            for (let k = 0; k < 2; k++) {
              const c = S.centers[k].p,
                col = CL_COL[k];
              const r = await row(
                [
                  { t: `d^2(B, c_{\\text{${k ? 'red' : 'blue'}}})`, c: col },
                  '=',
                  '(',
                  { t: '4', k: 'bx' },
                  '-',
                  { t: String(c[0]), k: 'cx' },
                  ')^2',
                  '+',
                  '(',
                  { t: '4', k: 'by' },
                  '-',
                  { t: String(c[1]), k: 'cy' },
                  ')^2',
                  '=',
                  { t: String(d2(PTS.B, c)), k: 'v', c: col },
                ],
                1.4,
                0.05 - k * 0.7,
                { size: 28, gap: 0.05, maxW: 5.5 },
              );
              keep(r);
              const slots = ['bx', 'by', 'cx', 'cy'].map((kk) => r.byKey(kk));
              const skel = r.filter((m) => !slots.includes(m) && m !== r.byKey('v'));
              // dashed spoke from B to the center, labelled with its length d = sqrt(d^2)
              const spoke = dline(W(PTS.B), W(c), col, 3);
              const d = Math.sqrt(d2(PTS.B, c)),
                mid = [(PTS.B[0] + c[0]) / 2, (PTS.B[1] + c[1]) / 2];
              const dl = tex(
                `d = \\sqrt{${d2(PTS.B, c)}} \\approx ${f2(d)}`,
                [W(mid)[0] + (k ? 0.95 : 0.75), W(mid)[1] - (k ? 0.3 : 0.35), 0],
                { size: 20, color: col },
              );
              keep(spoke, dl);
              S.spokes = S.spokes || [];
              S.spokes[k] = spoke;
              S.spokeLab = S.spokeLab || [];
              S.spokeLab[k] = dl;
              await play(
                skel.map((m) => fadeIn(m, 0.3)),
                create(spoke, 0.5),
                fadeIn(dl, 0.5),
              );
              front();
              await fly(
                [
                  [S.tab.B.byKey('x'), slots[0]],
                  [S.tab.B.byKey('y'), slots[1]],
                  [S.readout[k].byKey('x'), slots[2]],
                  [S.readout[k].byKey('y'), slots[3]],
                ],
                0.7,
              );
              await play(write(r.byKey('v'), 0.4));
              lines.push(r);
            }
            const concl = keep(
              await texL('2 < 72 \\;\\Rightarrow\\; B \\text{ joins blue}', 1.4, -1.5, { size: 28, color: C.blue }),
            );
            // the losing spoke fades; B takes the winning center's color
            await play(write(concl[0], 0.6), recolor(S.spokes[1], C.dim, 0.5), recolor(S.spokeLab[1], C.grey, 0.5));
            await play(colorPoint('B', C.blue), tabColor('B', C.blue));
            if (!FAST) await play(new Flash(S.pts.B.dot, { color: C.blue, duration: 0.6 }));
            kmeansHover();
          },
        },
    ],
  };
  // ── copied from 05-pca-clustering/src/main.js lines 1406-1436 (K-Means playground tab) ──
  const KMEANS_PLAY = { // PORT: was an element of CLUSTERING_SECTIONS
      id: 'playground',
      name: 'K-Means playground',
      group: 'Clustering',
      steps: [
        {
          cap: 'Drag the centers or the points, then press <b>Iterate</b> until it converges.',
          sub: 'Try different starting centers and compare the inertia of the results.',
          sandbox: true,
          run: async () => {
            resetState();
            S.kp = JSON.parse(JSON.stringify(KP_PTS));
            await showPlot(!FAST, S.kp);
            S.centers = [makeCenter([3, 3], C.blue, 'c_{\\text{blue}}'), makeCenter([10, 10], C.red, 'c_{\\text{red}}')];
            scene.add(...S.centers.flatMap((c) => [c.shape, c.label]));
            S.draggables = Object.keys(S.kp).map((n) => ({
              w: () => W(S.kp[n]),
              move: (wx, wy) => {
                S.kp[n] = toGrid(wx, wy);
                S.pts[n].dot.moveTo(W(S.kp[n]));
                S.pts[n].label.moveTo(labelPos2(n, S.kp[n]));
                sandboxRedraw();
                setStatus('');
              },
            }));
            S.sandbox = true;
            sandboxRedraw();
          },
        },
      ],
  };

  // PORT: the page's tab list becomes the one tab this widget shows; it opens once MathJax is loaded
  const SECTIONS = [pick({ KMEANS_FIRST_STEPS, KMEANS_PLAY, HIER_PLAY })];
  loadMathJax().then(
    () => !dead && openSection(0),
    (e) => {
      $('cap').textContent = String(e.message || e);
    },
  );

  // PORT: cleanup when the widget is removed (MyST calls it on page change)
  return () => {
    dead = true;
    stageFit.disconnect();
    scene.renderer.getThreeRenderer().forceContextLoss(); // free the WebGL context now, not at garbage collection
    scene.dispose();
    el.replaceChildren();
  };
}
