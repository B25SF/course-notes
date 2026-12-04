// Hierarchical clustering playground from data100-viz 05-pca-clustering, as a matplotlib-style figure
// (scatter plot and dendrogram side by side). Drag the points, switch the linkage, move the cut;
// the dendrogram and the merge table follow.
//
// Model: {} (no settings)

import { setup, tex, svg, subLabel, axes, pointMarker, draggable, niceTicks, COL, INK } from '../mpl/fig.js';

const START = { A: [7, 9], B: [4, 4], C: [0, 3], D: [9, 9], E: [3, 4], F: [5, 5] };
const NAMES = Object.keys(START);
const LEFT = { A: true, E: true }; // point names drawn left of the point
const COLORS = [COL.blue, COL.orange, COL.green, COL.red, COL.purple, COL.brown];
const ABOVE = '#a8a8a8'; // merges above the cut
const LO = -0.5,
  HI = 10.5;
const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
const fmt = (x) => String(Math.round(x * 100) / 100);

// Agglomerative clustering, copied from data100-viz: returns the merges in order, the tree, and the leaf order.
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
  const walk = (c) => (c.kids ? c.kids.forEach(walk) : order.push(c.id));
  walk(root);
  return { merges, root, order };
}

const CSS = `
.val { width: 2.6em; } /* fixed width, so the slider never shifts */
.tbl { margin-top: 10px; font-size: 13.5px; overflow-x: auto; }
.tbl p { margin: 2px 0; }
table { border-collapse: collapse; margin: 4px 0; }
th { font-weight: 600; text-align: left; border-bottom: 1px solid #a8a29e; padding: 2px 14px 3px 0; vertical-align: bottom; }
td { padding: 1px 14px 1px 0; white-space: nowrap; }
td.n { text-align: right; font-variant-numeric: tabular-nums; }
tr.above td { color: #a8a29e; }
`;

function render({ el }) {
  const root = setup(el, CSS);
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Hierarchical clustering playground');
  root.innerHTML = `
    <div class="plot"></div>
    <div class="cap">Drag the points, switch the linkage, move the cut.</div>
    <div class="bar">
      <label>linkage <select class="link"><option value="single">single</option><option value="complete">complete</option><option value="average">average</option></select></label>
      <label>cut height <input class="cut" type="range" min="0" max="12" step="0.01" value="2.5"><span class="num val">2.50</span></label>
      <button class="reset">Reset points</button>
    </div>
    <div class="tbl"></div>`;
  const $ = (s) => root.querySelector(s);
  const fig = svg('svg', { viewBox: '0 0 660 300' }, $('.plot'));
  const sc = axes(fig, {
    box: [40, 20, 246, 236],
    xlim: [LO, HI],
    ylim: [LO, HI],
    xticks: [0, 2, 4, 6, 8, 10],
    yticks: [0, 2, 4, 6, 8, 10],
    xlabel: subLabel('x', '1'),
    ylabel: subLabel('x', '2'),
  });
  const dg = axes(fig, {
    box: [376, 20, 276, 236],
    xlim: [-0.6, NAMES.length - 0.4],
    ylim: [0, 6],
    xticks: NAMES.map((_, i) => i),
    title: 'Dendrogram',
    ylabel: 'linkage distance',
    grid: false,
  });
  const st = { pts: structuredClone(START), linkage: 'single', cut: 2.5 };
  const marks = {};
  for (const n of NAMES) {
    marks[n] = pointMarker(sc.data, n, { left: LEFT[n] });
    draggable(fig, marks[n].g, (px, py) => {
      st.pts[n] = sc.inv(px, py).map((v) => Math.round(Math.min(HI, Math.max(LO, v)) * 2) / 2); // snap to the 0.5 grid
      redraw();
    });
  }

  function redraw() {
    const { merges, root: tree, order } = hacCompute(st.pts, st.linkage);
    const below = (h) => h <= st.cut + 1e-9;
    // the clusters at the cut, each with its own color
    const atCut = [];
    const collect = (c) => (below(c.h) || !c.kids ? atCut.push(c) : c.kids.forEach(collect));
    collect(tree);
    const colOf = {};
    atCut.forEach((g, k) => g.members.forEach((n) => (colOf[n] = COLORS[k % COLORS.length])));

    // scatter: points, plus the pair of points that gives each merge's distance (single and complete linkage)
    sc.under.replaceChildren();
    for (const m of merges)
      if (m.via && below(m.h)) {
        const [a, b] = [m.via.a, m.via.b].map((n) => [sc.X(st.pts[n][0]), sc.Y(st.pts[n][1])]);
        svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: colOf[m.members[0]], 'stroke-width': 1.6 }, sc.under);
      }
    for (const n of NAMES) marks[n].set(sc.X(st.pts[n][0]), sc.Y(st.pts[n][1]), colOf[n], `${n} = (${st.pts[n].join(', ')})`);

    // dendrogram: the y axis grows when the merges get tall
    const maxH = Math.max(...merges.map((m) => m.h), 1e-6);
    const top = Math.max(5.65, maxH * 1.066);
    dg.draw({
      ylim: [0, top],
      yticks: niceTicks(0, top, 5),
      xtickLabels: order.map((n) => `<tspan style="fill:${colOf[n]}" font-weight="bold">${n}</tspan>`),
    });
    dg.data.replaceChildren();
    const pos = {};
    order.forEach((n, i) => (pos[n] = { x: i, h: 0 }));
    for (const m of merges) {
      const [a, b] = m.kids.map((k) => pos[k.id]);
      const col = below(m.h) ? colOf[m.members[0]] : ABOVE;
      const y = dg.Y(m.h);
      svg('polyline', { points: `${dg.X(a.x)},${dg.Y(a.h)} ${dg.X(a.x)},${y} ${dg.X(b.x)},${y} ${dg.X(b.x)},${dg.Y(b.h)}`, fill: 'none', stroke: col, 'stroke-width': 1.6 }, dg.data);
      pos[m.id] = { x: (a.x + b.x) / 2, h: m.h };
    }
    if (st.cut <= top) {
      const y = dg.Y(st.cut);
      svg('line', { x1: dg.box[0], x2: dg.box[0] + dg.box[2], y1: y, y2: y, stroke: INK, 'stroke-width': 1, 'stroke-dasharray': '5 3' }, dg.data);
    }

    // merge table: where every merge height comes from
    const set = (ms) => (ms.length === 1 ? ms[0] : `\\{${ms.slice().sort().join(',')}\\}`);
    const rule = { single: '\\min', complete: '\\max', average: '\\text{avg}' }[st.linkage];
    const rows = merges
      .map((m, i) => {
        const [A, B] = m.kids;
        const via = m.via ? tex(`d(${m.via.a},${m.via.b})`) : `avg of ${A.members.length * B.members.length} pairs`;
        return `<tr class="${below(m.h) ? '' : 'above'}"><td class="n">${i + 1}</td><td>${tex(`${set(A.members)} + ${set(B.members)}`)}</td><td>${via}</td><td class="n"><b>${fmt(m.h)}</b></td><td class="n">${NAMES.length - i - 1}</td></tr>`;
      })
      .join('');
    $('.tbl').innerHTML = `
      <p class="muted">Each row joins the two closest clusters. Linkage distance ${tex(`= ${rule}`)} over all point pairs (${st.linkage} linkage).</p>
      <table><tr><th>merge</th><th>clusters joined</th><th>computed from</th><th>linkage distance</th><th>clusters left</th></tr>${rows}</table>
      <p>cut at <span class="num">${st.cut.toFixed(2)}</span> → <b>K = ${atCut.length}</b></p>`;
  }

  $('.link').onchange = () => {
    st.linkage = $('.link').value;
    redraw();
  };
  $('.cut').oninput = () => {
    st.cut = +$('.cut').value;
    $('.val').textContent = st.cut.toFixed(2);
    redraw();
  };
  $('.reset').onclick = () => {
    st.pts = structuredClone(START);
    redraw();
  };
  redraw();

  return () => el.replaceChildren();
}

export default { render };
