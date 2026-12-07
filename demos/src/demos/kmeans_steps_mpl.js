// K-Means, step by step: data100-viz 05-pca-clustering's K-Means tab, drawn as a matplotlib-style
// figure. Step 3 computes B's squared distance to each center, step 4 assigns every point, step 5
// moves each center to the average of its points, step 6 assigns again and finds nothing changed.
// Numbers that a formula uses visibly fly in from the point table or the center readout, and the
// new averages fly into the readout while the centers move there.
//
// Model: {} (no settings)

import { setup, tex, withMath, svg, subLabel, axes, pointMarker, centerMarker, animator, tooltip, COL, INK } from '../mpl/fig.js';
import { d2, fmt, mean, assign, groups, distTip, regions } from '../mpl/fig.js';

const PTS = { A: [7, 9], B: [4, 4], C: [0, 3], D: [9, 9], E: [3, 4], F: [5, 5] };
const NAMES = Object.keys(PTS);
const CL = [COL.blue, COL.red];
const CN = ['blue', 'red'];
const DIM = '#b0b0b0'; // greyed out
const TEXT = '#44403c'; // the figure's text color
const C0 = [[3, 3], [10, 10]]; // starting centers
const ASG = assign(PTS, C0); // the new centers give the same assignment
const G = groups(ASG); // blue: B, C, E, F; red: A, D
const C1 = G.map((g) => mean(g, PTS)); // new centers (3, 4) and (8, 9)
const LEFT = { A: true, E: true }; // point names drawn left of the point
const labelAt = (c) => (c[0] > 8.5 ? [-11, 4] : [10, 17]); // a center's label: on the left near the right edge
const centersAt = (i) => (i === 0 ? null : i >= 4 ? C1 : C0);
// a point's color after step i: grey; B is blue after step 3; every point has its cluster's color after step 4
const colorAt = (i, n) => (i >= 3 || (i === 2 && n === 'B') ? CL[ASG[n]] : COL.grey);

const STEPS = [
  { cap: 'Six points, $K = 2$ clusters.' },
  { cap: 'Start the two centers at $(3, 3)$ and $(10, 10)$.' },
  { cap: '<b>Assign</b>: find whether B is closer to $c_{\\text{blue}}$ or $c_{\\text{red}}$.' },
  { cap: '<b>Assign</b> every point the same way.', sub: 'The smaller distance is in color; the larger one is greyed out.' },
  {
    cap: '<b>Update</b>: each center moves to the average of its points.',
    ans: 'New centers: $c_{\\text{blue}} = (3, 4)$, $c_{\\text{red}} = (8, 9)$',
  },
  { cap: '<b>Assign</b> again with the new centers.', ans: 'Blue cluster is still B, C, E, F, so 0 points change: converged' },
];

const CSS = `
.top { display: flex; flex-wrap: wrap; gap: 4px 18px; align-items: center; }
.plot { flex: 1 1 300px; max-width: 360px; }
.side { flex: 1 1 220px; }
.pts { display: grid; grid-template-columns: auto auto; gap: 2px 26px; justify-content: start; }
.side hr { border: 0; border-top: 1px solid #d6d3d1; margin: 8px 0; }
.work { min-height: 10.4em; margin-top: 4px; }
.work div { white-space: nowrap; }
.ind { padding-left: 1.2em; }
.asg { border-collapse: collapse; }
.asg th { font-weight: normal; text-align: left; padding: 0 12px 0 0; }
.asg td { text-align: center; padding: 0 7px; min-width: 2.4em; }
.cap { min-height: 3em; }
.ans { color: ${COL.green}; }
.dots { margin-left: auto; display: flex; gap: 6px; }
.dots button { width: 10px; height: 10px; padding: 0; border: 0; border-radius: 50%; background: #d6d3d1; }
.dots button.done { background: #9ecae1; }
.dots button.on { background: ${COL.blue}; }
.dots button:hover { background: #6baed6; }
`;

function render({ el }) {
  const root = setup(el, CSS);
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'K-Means, step by step');
  root.tabIndex = 0; // so ← and → work while the widget has focus
  root.innerHTML = `
    <div class="top">
      <div class="plot"></div>
      <div class="side"><div class="pts"></div><hr><div class="readout"></div></div>
    </div>
    <div class="work"></div>
    <div class="cap"></div>
    <div class="bar">
      <button class="back">Back</button><button class="next">Next</button><button class="replay">Replay</button>
      <span class="dots">${STEPS.map((_, k) => `<button data-k="${k}" title="step ${k + 1}"></button>`).join('')}</span>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const all = (s) => [...root.querySelectorAll(s)];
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
  const tip = tooltip(root);
  let cur = 0;
  let cms = []; // the center markers

  const readout = (cs, slot = '') =>
    cs
      ? cs
          .map(
            (c, k) =>
              `<div class="ro" style="color:${CL[k]}">${tex(`c_{\\text{${CN[k]}}} = (\\htmlClass{c${k}-x ${slot}}{${fmt(c[0])}},\\ \\htmlClass{c${k}-y ${slot}}{${fmt(c[1])}})`)}</div>`,
          )
          .join('')
      : '<div>&nbsp;</div><div>&nbsp;</div>'; // keeps the height, so the layout doesn't jump

  const HDR = `<div class="hdr muted">${tex('d^2 = (x_1 - c_1)^2 + (x_2 - c_2)^2')}</div>`;
  // the formulas under the plot for step i. Numbers that fly in are \htmlClass slots.
  function work(i) {
    if (i === 2)
      return (
        HDR +
        C0.map((c, k) => {
          const s = (key, v) => `\\htmlClass{w${k}-${key} slot}{${v}}`;
          return `<div class="line${k}">${tex(
            `{\\color{${CL[k]}}d^2(B, c_{\\text{${CN[k]}}})} = (${s('bx', 4)} - ${s('cx', c[0])})^2 + (${s('by', 4)} - ${s('cy', c[1])})^2 = \\htmlClass{res}{\\color{${CL[k]}}${d2(PTS.B, c)}}`,
          )}</div>`;
        }).join('') +
        `<div class="concl" style="color:${CL[0]}">${tex('2 < 72 \\;\\Rightarrow\\; B \\text{ joins blue}')}</div>`
      );
    if (i === 3 || i === 5) {
      // one column per point: its squared distance to each center, and the cluster it joins
      const cs = centersAt(i),
        a = assign(PTS, cs);
      const cells = (f) => NAMES.map((n) => `<td class="p-${n}">${f(n)}</td>`).join('');
      const colored = (c, t) => `<span style="color:${c}">${tex(t)}</span>`;
      const rows = [
        `<th class="muted">${tex('\\text{point}')}</th>${cells((n) => tex(n))}`,
        ...[0, 1].map(
          (k) =>
            `<th>${colored(CL[k], `d^2(\\cdot,\\,c_{\\text{${CN[k]}}})`)}</th>${cells((n) => colored(a[n] === k ? CL[k] : DIM, fmt(d2(PTS[n], cs[k]))))}`,
        ),
        `<th class="muted">${tex('\\to')}</th>${cells((n) => colored(CL[a[n]], `\\text{${CN[a[n]]}}`))}`,
      ];
      const sum =
        i === 3
          ? G.map((g, k) => colored(CL[k], `\\text{${CN[k]}} = \\{${g.join(', ')}\\}`)).join('&emsp;&emsp;')
          : colored(COL.green, '\\text{no point changed} \\;\\Rightarrow\\; \\text{converged}');
      return `${HDR}<table class="asg">${rows.map((r) => `<tr>${r}</tr>`).join('')}</table><div class="sum">${sum}</div>`;
    }
    if (i === 4)
      // each new coordinate is the average of the cluster's coordinates
      return G.map((g, k) => {
        const head = `<div class="u${k}-h" style="color:${CL[k]}">${tex(`c_{\\text{${CN[k]}}} = \\text{average of } ${g.join(', ')}`)}</div>`;
        const rows = [0, 1].map((a) => {
          const terms = g.map((n) => `\\htmlClass{u${k}${a}-${n} slot}{${PTS[n][a]}}`).join(' + ');
          return `<div class="u${k}${a} ind" style="color:${CL[k]}">${tex(
            `{\\color{${COL.grey}}x_${a + 1}:}\\ \\tfrac{1}{${g.length}}\\big(${terms}\\big) = \\htmlClass{res}{${fmt(C1[k][a])}}`,
          )}</div>`;
        });
        return head + rows.join('');
      }).join('');
    return '';
  }

  // Draw step i in its finished state. Every element a step animates gets a class, so play() can find it.
  function draw(i) {
    tip.hide();
    const cs = centersAt(i);
    // plot
    ax.under.replaceChildren();
    ax.data.replaceChildren();
    if (i === 3 || i === 5) regions(ax, cs, CL);
    if (i === 2)
      C0.forEach((c, k) => {
        const [x1, y1] = P(PTS.B),
          [x2, y2] = P(c);
        const col = k === 0 ? CL[0] : DIM;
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
      m.set(...P(PTS[n]), colorAt(i, n));
      m.g.classList.add('pt', `pt-${n}`);
      tip.attach(m.g, () => distTip(n, PTS[n], cs, CL, CN));
    }
    cms = (cs || []).map((c, k) => {
      const m = centerMarker(ax.data, CL[k], subLabel('c', CN[k]));
      m.set(...P(c), `c_${CN[k]} = (${c.map(fmt).join(', ')})`, labelAt(c));
      m.g.classList.add('center');
      return m;
    });

    // point table and center readout: the numbers here are the sources that fly into the formulas
    $('.pts').innerHTML = [0, 3, 1, 4, 2, 5]
      .map((j) => {
        const n = NAMES[j],
          [x, y] = PTS[n];
        const col = colorAt(i, n) === COL.grey ? '' : `style="color:${colorAt(i, n)}"`;
        return `<div class="row-${n}" ${col}>${tex(`${n} = (\\htmlClass{s-${n}-x}{${x}},\\ \\htmlClass{s-${n}-y}{${y}})`)}</div>`;
      })
      .join('');
    $('.readout').innerHTML = readout(cs);
    $('.work').innerHTML = work(i);

    const s = STEPS[i];
    $('.cap').innerHTML =
      withMath(s.cap) +
      (s.sub ? ` <span class="muted">${withMath(s.sub)}</span>` : '') +
      (s.ans ? `<div class="ans">${withMath(s.ans)}</div>` : '');
    all('.dots button').forEach((b, k) => (b.className = k === i ? 'on' : k < i ? 'done' : ''));
    $('.back').disabled = i === 0;
    $('.next').disabled = i === STEPS.length - 1;
  }

  // a point's color in the plot (dot and name) and in the point table
  const ink = (c) => (c === COL.grey ? INK : c);
  const rowInk = (c) => (c === COL.grey ? TEXT : c);
  function paint(n, c) {
    $(`.pt-${n} .dot`).style.fill = c;
    $(`.pt-${n} text`).style.fill = ink(c);
    $(`.row-${n}`).style.color = rowInk(c);
  }
  const recolor = (r, n, from, to, ms = 500) => [
    r.anim($(`.pt-${n} .dot`), [{ fill: from }, { fill: to }], ms),
    r.anim($(`.pt-${n} text`), [{ fill: ink(from) }, { fill: ink(to) }], ms),
    r.anim($(`.row-${n}`), [{ color: rowInk(from) }, { color: rowInk(to) }], ms),
  ];
  const hide = (els) => els.forEach((e) => (e.style.opacity = 0));
  const fadeOut = (r, e, ms = 400) => r.anim(e, [{ opacity: 1 }, { opacity: 0 }], ms);
  const moveCenter = (r, k, from, to, ms) =>
    r.anim(cms[k].g, [from, to].map((c) => ({ transform: `translate(${P(c)[0]}px, ${P(c)[1]}px)` })), ms);

  // steps 4 and 6: one point at a time, its spokes to both centers, its distances, then its color
  async function playAssign(r, i) {
    const cs = centersAt(i),
      a = assign(PTS, cs);
    const regs = [...ax.under.children];
    hide([...regs, ...all('.asg th'), ...all('.asg td'), $('.sum')]);
    NAMES.forEach((n) => paint(n, colorAt(i - 1, n)));
    await Promise.all(all('.asg th').map((e) => r.fadeIn(e, 400)));
    for (const n of NAMES) {
      const [x1, y1] = P(PTS[n]);
      const spokes = cs.map((c, k) => {
        const [x2, y2] = P(c);
        return svg('line', { x1, y1, x2, y2, stroke: CL[k], 'stroke-width': k === a[n] ? 2 : 1, 'stroke-dasharray': '5 3' }, ax.under);
      });
      await Promise.all([...spokes, ...all(`.p-${n}`)].map((e) => r.fadeIn(e, 600)));
      await Promise.all([...recolor(r, n, colorAt(i - 1, n), colorAt(i, n)), ...spokes.map((e) => fadeOut(r, e, 500))]);
      spokes.forEach((e) => e.remove());
    }
    await r.fadeIn($('.sum'), 500);
    await Promise.all(regs.map((e) => r.fadeIn(e, 600)));
  }

  // step 5: the cluster's coordinates fly into each average; the averages fly into the readout as the centers move
  async function playUpdate(r) {
    cms.forEach((m, k) => m.set(...P(C0[k]), null, labelAt(C0[k])));
    $('.readout').innerHTML = readout(C0);
    const regs = regions(ax, C0, CL);
    hide(all('.work > div'));
    all('.work .slot, .work .res').forEach((e) => e.classList.add('slot-wait'));
    for (const k of [0, 1]) {
      await r.fadeIn($(`.u${k}-h`), 500);
      for (const a of [0, 1]) {
        await r.fadeIn($(`.u${k}${a}`), 300);
        await Promise.all(G[k].map((n) => r.fly($(`.s-${n}-${'xy'[a]}`), $(`.u${k}${a}-${n}`), 800)));
        const res = $(`.u${k}${a} .res`);
        res.classList.remove('slot-wait');
        await r.fadeIn(res, 400);
        await r.sleep(150);
      }
    }
    await Promise.all([...regs, ...all('.ro')].map((e) => fadeOut(r, e)));
    $('.readout').innerHTML = readout(C1, 'slot-wait');
    hide(all('.ro'));
    await Promise.all([
      ...all('.ro').map((e) => r.fadeIn(e, 400)),
      ...[0, 1].flatMap((k) => [0, 1].map((a) => r.fly($(`.u${k}${a} .res`), $(`.c${k}-${'xy'[a]}`), 900))),
      ...[0, 1].map((k) => moveCenter(r, k, C0[k], C1[k], 900)),
    ]);
    regs.forEach((e) => e.remove());
    cms.forEach((m, k) => m.set(...P(C1[k]), null, labelAt(C1[k])));
  }

  // Animate step i: draw its finished state, put the animated parts back to how they looked before, then animate.
  const play = (i) =>
    run.play(async (r) => {
      draw(i);
      if (i === 0) {
        hide([...all('.pt'), ...all('.pts > div')]);
        await Promise.all([...all('.pt'), ...all('.pts > div')].map((e) => r.fadeIn(e, 500)));
      } else if (i === 1) {
        hide([...all('.center'), ...all('.ro')]);
        await Promise.all([...all('.center'), ...all('.ro')].map((e) => r.fadeIn(e, 500)));
      } else if (i === 2) {
        paint('B', COL.grey);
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
          ...lost.map((e) => r.anim(e, e.tagName === 'line' ? [{ stroke: CL[1] }, { stroke: DIM }] : [{ fill: CL[1] }, { fill: DIM }], 500)),
        ]);
        await Promise.all(recolor(r, 'B', COL.grey, CL[0]));
      } else if (i === 3 || i === 5) await playAssign(r, i);
      else if (i === 4) await playUpdate(r);
    });

  const go = (i) => {
    cur = i;
    run.stop();
    draw(i);
  };
  // Next: animate the next step; pressed during an animation, it finishes the current step at once
  const next = () => {
    if (run.busy) go(cur);
    else if (cur < STEPS.length - 1) play(++cur);
  };
  const back = () => cur > 0 && go(cur - 1); // instant
  $('.next').onclick = next;
  $('.back').onclick = back;
  $('.replay').onclick = () => play(cur);
  // a dot: the next step animates, any other step shows at once
  all('.dots button').forEach((b, k) => (b.onclick = () => (k === cur + 1 && !run.busy ? next() : go(k))));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') back();
    else return;
    e.preventDefault();
  });
  draw(0);

  return () => {
    run.stop();
    el.replaceChildren();
  };
}

export default { render };
