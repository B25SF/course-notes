// K-Means, step by step: the first three steps of data100-viz 05-pca-clustering's K-Means tab,
// drawn as a matplotlib-style figure. Step 3 computes B's squared distance to each center, and
// every number in those formulas visibly flies in from the point table or the center readout.
//
// Model: {} (no settings)

import { setup, tex, withMath, svg, subLabel, axes, pointMarker, centerMarker, animator, COL, INK } from '../mpl/fig.js';

const PTS = { A: [7, 9], B: [4, 4], C: [0, 3], D: [9, 9], E: [3, 4], F: [5, 5] };
const NAMES = Object.keys(PTS);
const CENTERS = [[3, 3], [10, 10]];
const CL = [COL.blue, COL.red];
const CN = ['blue', 'red'];
const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
const LEFT = { A: true, E: true }; // point names drawn left of the point
const CLABEL = [[10, 17], [-11, 4]]; // where each center's label sits

const STEPS = [
  'Six points, $K = 2$ clusters.',
  'Start the two centers at $(3, 3)$ and $(10, 10)$.',
  '<b>Assign</b>: find whether B is closer to $c_{\\text{blue}}$ or $c_{\\text{red}}$.',
];

const CSS = `
.top { display: flex; flex-wrap: wrap; gap: 4px 18px; align-items: center; }
.plot { flex: 1 1 300px; max-width: 360px; }
.side { flex: 1 1 220px; }
.pts { display: grid; grid-template-columns: auto auto; gap: 2px 26px; justify-content: start; }
.side hr { border: 0; border-top: 1px solid #d6d3d1; margin: 8px 0; }
.work { min-height: 7.4em; margin-top: 4px; }
.work div { white-space: nowrap; }
.count { margin-left: auto; font-size: 13px; }
`;

function render({ el }) {
  const root = setup(el, CSS);
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'K-Means, step by step');
  root.innerHTML = `
    <div class="top">
      <div class="plot"></div>
      <div class="side"><div class="pts"></div><hr><div class="readout"></div></div>
    </div>
    <div class="work"></div>
    <div class="cap"></div>
    <div class="bar">
      <button class="back">Back</button><button class="next">Next</button><button class="replay">Replay</button>
      <span class="count muted"></span>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const fig = svg('svg', { viewBox: '0 0 330 312' }, $('.plot'));
  const ax = axes(fig, {
    box: [44, 8, 276, 262],
    xlim: [-0.5, 10.5],
    ylim: [-0.5, 10.5],
    xticks: [0, 2, 4, 6, 8, 10],
    yticks: [0, 2, 4, 6, 8, 10],
    xlabel: subLabel('x', '1'),
    ylabel: subLabel('x', '2'),
  });
  const P = (p) => [ax.X(p[0]), ax.Y(p[1])];
  const run = animator(root);
  let cur = 0;

  // Draw step i in its finished state. Every element a step animates gets a class, so play() can find it.
  function draw(i) {
    // plot
    ax.data.replaceChildren();
    if (i >= 2)
      CENTERS.forEach((c, k) => {
        const [x1, y1] = P(PTS.B),
          [x2, y2] = P(c);
        const col = k === 0 ? CL[0] : '#b0b0b0';
        const line = svg('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': 1.5, 'stroke-dasharray': '5 3', class: `spoke${k}` }, ax.data);
        line.style.stroke = col;
        const d = d2(PTS.B, c);
        const lab = svg(
          'text',
          { x: (x1 + x2) / 2 + 7, y: (y1 + y2) / 2 + 13, 'font-size': 10.5, class: `spoke${k}` },
          ax.data,
          `<tspan font-style="italic">d</tspan> = √${d} ≈ ${Math.sqrt(d).toFixed(2)}`,
        );
        lab.style.fill = col;
      });
    for (const n of NAMES) {
      const m = pointMarker(ax.data, n, { left: LEFT[n] });
      m.set(...P(PTS[n]), n === 'B' && i >= 2 ? CL[0] : COL.grey, `${n} = (${PTS[n].join(', ')})`);
      m.g.classList.add('pt', `pt-${n}`);
    }
    if (i >= 1)
      CENTERS.forEach((c, k) => {
        const m = centerMarker(ax.data, CL[k], subLabel('c', CN[k]));
        m.set(...P(c), `c_${CN[k]} = (${c.join(', ')})`, CLABEL[k]);
        m.g.classList.add('center');
      });

    // point table and center readout: the numbers here are the sources that fly into the formulas
    $('.pts').innerHTML = [0, 3, 1, 4, 2, 5]
      .map((j) => {
        const n = NAMES[j],
          [x, y] = PTS[n];
        const col = n === 'B' && i >= 2 ? `style="color:${CL[0]}"` : '';
        return `<div class="row-${n}" ${col}>${tex(`${n} = (\\htmlClass{s-${n}-x}{${x}},\\ \\htmlClass{s-${n}-y}{${y}})`)}</div>`;
      })
      .join('');
    $('.readout').innerHTML =
      i >= 1
        ? CENTERS.map(
            (c, k) =>
              `<div class="ro" style="color:${CL[k]}">${tex(`c_{\\text{${CN[k]}}} = (\\htmlClass{c${k}-x}{${c[0]}},\\ \\htmlClass{c${k}-y}{${c[1]}})`)}</div>`,
          ).join('')
        : '<div>&nbsp;</div><div>&nbsp;</div>'; // keeps the height, so the layout doesn't jump

    // step 3: the squared distances from B to each center
    $('.work').innerHTML =
      i >= 2
        ? `<div class="hdr muted">${tex('d^2 = (x_1 - c_1)^2 + (x_2 - c_2)^2')}</div>` +
          CENTERS.map((c, k) => {
            const s = (key, v) => `\\htmlClass{w${k}-${key} slot}{${v}}`;
            return `<div class="line${k}">${tex(
              `{\\color{${CL[k]}}d^2(B, c_{\\text{${CN[k]}}})} = (${s('bx', 4)} - ${s('cx', c[0])})^2 + (${s('by', 4)} - ${s('cy', c[1])})^2 = \\htmlClass{res}{\\color{${CL[k]}}${d2(PTS.B, c)}}`,
            )}</div>`;
          }).join('') +
          `<div class="concl" style="color:${CL[0]}">${tex('2 < 72 \\;\\Rightarrow\\; B \\text{ joins blue}')}</div>`
        : '';

    $('.cap').innerHTML = withMath(STEPS[i]);
    $('.count').textContent = `${i + 1} / ${STEPS.length}`;
    $('.back').disabled = i === 0;
    $('.next').disabled = i === STEPS.length - 1;
  }

  // Animate step i: draw its finished state, put the animated parts back to how they looked before, then animate.
  const play = (i) =>
    run.play(async (r) => {
      draw(i);
      const all = (s) => [...root.querySelectorAll(s)];
      const hide = (els) => els.forEach((e) => (e.style.opacity = 0));
      if (i === 0) {
        hide([...all('.pt'), ...all('.pts > div')]);
        await Promise.all([...all('.pt'), ...all('.pts > div')].map((e) => r.fadeIn(e, 500)));
      } else if (i === 1) {
        hide([...all('.center'), ...all('.ro')]);
        await Promise.all([...all('.center'), ...all('.ro')].map((e) => r.fadeIn(e, 500)));
      } else if (i === 2) {
        const B = $('.pt-B .dot'),
          Bname = $('.pt-B text'),
          row = $('.row-B');
        B.style.fill = COL.grey;
        Bname.style.fill = INK;
        row.style.color = '';
        const lost = all('.spoke1');
        lost.forEach((e) => (e.style[e.tagName === 'line' ? 'stroke' : 'fill'] = CL[1]));
        hide([$('.hdr'), $('.line0'), $('.line1'), $('.concl'), ...all('.spoke0'), ...lost]);
        all('.slot, .res').forEach((e) => e.classList.add('slot-wait'));
        await r.fadeIn($('.hdr'), 500);
        for (const k of [0, 1]) {
          await Promise.all([$(`.line${k}`), ...all(`.spoke${k}`)].map((e) => r.fadeIn(e, 500)));
          await r.sleep(150);
          // B's coordinates and the center's coordinates fly into the formula
          await Promise.all([
            r.fly($('.s-B-x'), $(`.w${k}-bx`), 750),
            r.fly($('.s-B-y'), $(`.w${k}-by`), 750),
            r.fly($(`.c${k}-x`), $(`.w${k}-cx`), 750),
            r.fly($(`.c${k}-y`), $(`.w${k}-cy`), 750),
          ]);
          const res = $(`.line${k} .res`);
          res.classList.remove('slot-wait');
          await r.fadeIn(res, 400);
          await r.sleep(250);
        }
        // the farther center's spoke turns grey; B takes the closer center's color
        await Promise.all([
          r.fadeIn($('.concl'), 500),
          ...lost.map((e) => r.anim(e, e.tagName === 'line' ? [{ stroke: CL[1] }, { stroke: '#b0b0b0' }] : [{ fill: CL[1] }, { fill: '#b0b0b0' }], 500)),
        ]);
        await Promise.all([
          r.anim(B, [{ fill: COL.grey }, { fill: CL[0] }], 500),
          r.anim(Bname, [{ fill: INK }, { fill: CL[0] }], 500),
          r.anim(row, [{ color: '#44403c' }, { color: CL[0] }], 500),
        ]);
      }
    });

  const go = (i) => {
    cur = i;
    run.stop();
    draw(i);
  };
  // Next: animate the next step; pressed during an animation, it finishes the current step at once
  $('.next').onclick = () => {
    if (run.busy) go(cur);
    else if (cur < STEPS.length - 1) play(++cur);
  };
  $('.back').onclick = () => cur > 0 && go(cur - 1); // instant
  $('.replay').onclick = () => play(cur);
  draw(0);

  return () => {
    run.stop();
    el.replaceChildren();
  };
}

export default { render };
