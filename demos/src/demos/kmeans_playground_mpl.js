// K-Means playground from data100-viz 05-pca-clustering, as a matplotlib-style figure.
// Drag the centers or the points, press Iterate until it converges; the inertia is shown below.
// On each Iterate, the averages fly into the centers' coordinates while the centers move there.
//
// Model: {} (no settings)

import { setup, tex, svg, subLabel, axes, pointMarker, centerMarker, draggable, animator, tooltip, COL } from '../mpl/fig.js';
import { d2, fmt, mean, assign, groups, distTip, regions } from '../mpl/fig.js';

const START_PTS = { A: [2, 4], B: [2, 6], C: [8, 4], D: [8, 6] };
const START_CENTERS = [[3, 3], [10, 10]];
const CL = [COL.blue, COL.red];
const CN = ['blue', 'red'];
const LO = -0.5,
  HI = 10.5;
const clamp = (v) => Math.min(HI, Math.max(LO, v));

const CSS = `
.plot { max-width: 440px; margin: 0 auto; }
.status { color: ${COL.green}; }
.info { margin-top: 6px; font-size: 14.5px; }
.info > div { white-space: nowrap; overflow-x: auto; overflow-y: hidden; }
`;

function render({ el }) {
  const root = setup(el, CSS);
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'K-Means playground');
  root.innerHTML = `
    <div class="plot"></div>
    <div class="cap">Drag the centers or the points, then press <b>Iterate</b> until it converges.
      <span class="muted">Try different starting centers and compare the inertia of the results.</span></div>
    <div class="bar"><button class="iter">Iterate</button><button class="reset">Reset</button><span class="status"></span></div>
    <div class="info"></div>`;
  const $ = (s) => root.querySelector(s);
  const fig = svg('svg', { viewBox: '0 0 400 382' }, $('.plot'));
  const ax = axes(fig, {
    box: [44, 8, 346, 332],
    xlim: [LO, HI],
    ylim: [LO, HI],
    xticks: [0, 2, 4, 6, 8, 10],
    yticks: [0, 2, 4, 6, 8, 10],
    xlabel: subLabel('x', '1'),
    ylabel: subLabel('x', '2'),
  });
  const P = (p) => [ax.X(p[0]), ax.Y(p[1])];
  const run = animator(root);
  const tip = tooltip(root);
  let pts, cs;

  const marks = {};
  for (const n of Object.keys(START_PTS)) {
    marks[n] = pointMarker(ax.data, n);
    tip.attach(marks[n].g, () => distTip(n, pts[n], cs, CL, CN));
    draggable(fig, marks[n].g, (px, py) => {
      pts[n] = ax.inv(px, py).map((v) => Math.round(clamp(v) * 2) / 2); // snap to the 0.5 grid
      redraw();
    }, () => !run.busy);
  }
  const centers = CL.map((c, k) => centerMarker(ax.data, c, subLabel('c', CN[k])));
  centers.forEach((m, k) =>
    draggable(fig, m.g, (px, py) => {
      cs[k] = ax.inv(px, py).map(clamp);
      redraw();
    }, () => !run.busy),
  );
  // center label: below right, or on the left near the right edge, or above near the bottom
  const labelAt = (c) => [c[0] > 8.5 ? -11 : 10, c[1] < 1 ? -9 : 17];
  const placeCenter = (k, c) => centers[k].set(...P(c), `c_${CN[k]} = (${c.map(fmt).join(', ')})`, labelAt(c));

  const centerTex = (k, c, slot = '') =>
    tex(`c_{\\text{${CN[k]}}} = (\\htmlClass{c${k}-x ${slot}}{${fmt(c[0])}},\\ \\htmlClass{c${k}-y ${slot}}{${fmt(c[1])}})`);
  const avgTex = (k, g) =>
    g.length ? tex(`(\\htmlClass{a${k}-x}{${fmt(mean(g, pts)[0])}},\\ \\htmlClass{a${k}-y}{${fmt(mean(g, pts)[1])}})`) : '—';
  // the info lines: each center, its points and their average; then the inertia
  function info(shownCs, a, slot) {
    const g = groups(a);
    const ds = Object.keys(pts).map((n) => `{\\color{${CL[a[n]]}}${fmt(d2(pts[n], cs[a[n]]))}}`);
    const total = Object.keys(pts).reduce((s, n) => s + d2(pts[n], cs[a[n]]), 0);
    $('.info').innerHTML =
      [0, 1]
        .map((k) => `<div style="color:${CL[k]}">${centerTex(k, shownCs[k], g[k].length ? slot : '')}: points {${g[k].join(', ') || '∅'}}, average ${avgTex(k, g[k])}</div>`)
        .join('') +
      `<div>${tex(`\\text{inertia} = \\textstyle\\sum d^2(\\text{point}, \\text{its center}) = ${ds.join(' + ')} = \\mathbf{${fmt(total)}}`)}</div>`;
  }

  function redraw() {
    const a = assign(pts, cs);
    for (const n of Object.keys(pts)) marks[n].set(...P(pts[n]), CL[a[n]]);
    centers.forEach((m, k) => {
      m.g.getAnimations().forEach((x) => x.cancel()); // drop a finished Iterate move
      placeCenter(k, cs[k]);
    });
    // shaded halves of the plot and the dashed boundary between them
    ax.under.replaceChildren();
    regions(ax, cs, CL);
    info(cs, a);
    $('.status').textContent = '';
  }

  // Iterate: each center moves to the average of its points
  $('.iter').onclick = () => {
    if (run.busy) return;
    const a = assign(pts, cs);
    const nc = groups(a).map((g, k) => (g.length ? mean(g, pts) : cs[k]));
    if (!nc.some((p, k) => d2(p, cs[k]) > 1e-12)) {
      $('.status').textContent = 'converged ✓';
      return;
    }
    run.play(async (r) => {
      ax.under.replaceChildren();
      info(nc, a, 'slot-wait'); // new center coordinates, hidden until the averages land there
      const move = (k) => {
        const [x0, y0] = P(cs[k]),
          [x1, y1] = P(nc[k]);
        return r.anim(centers[k].g, [{ transform: `translate(${x0}px, ${y0}px)` }, { transform: `translate(${x1}px, ${y1}px)` }], 800);
      };
      const flies = [0, 1].flatMap((k) =>
        $(`.a${k}-x`) ? ['x', 'y'].map((c) => r.fly($(`.a${k}-${c}`), $(`.c${k}-${c}`), 800)) : [],
      );
      await Promise.all([move(0), move(1), ...flies]);
      await r.sleep(350);
      cs = nc;
    }).then(redraw);
  };
  const reset = () => {
    run.stop();
    pts = structuredClone(START_PTS);
    cs = structuredClone(START_CENTERS);
    redraw();
  };
  $('.reset').onclick = reset;
  reset();

  return () => {
    run.stop();
    el.replaceChildren();
  };
}

export default { render };
