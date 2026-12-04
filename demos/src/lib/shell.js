// The page around the canvas: HTML and CSS from data100-viz/05-pca-clustering/src/index.html.
//
// The CSS is the page's <style> block, copied. PORT: :root, html and body became .d100 (the widget's
// root element), since a shadow root has none of them. The HTML is the page's body minus the
// header and the tab bar.

const CSS = `
:host, .d100 { --mute:#8a8a8a; --blue:#58C4DD; --yellow:#FFFF00; --green:#83C167; }
* { box-sizing:border-box; }
.d100 { margin:0; border-radius:6px; outline:none; background:#000; color:#eee; }
.d100 { font-family:KaTeX_Main, "Latin Modern Roman", "CMU Serif", Georgia, serif; }
.wrap { max-width:1180px; margin:0 auto; padding:14px 20px 24px; }
header { display:flex; align-items:baseline; gap:14px; margin-bottom:10px; }
header h1 { margin:0; font-weight:normal; font-size:24px; }
header h1 span { color:var(--blue); }
#stage { position:relative; width:100%; aspect-ratio:14/8; border-radius:4px; overflow:hidden; background:#000; touch-action:none; outline:1px solid #1a1a1a; }
#stage canvas { width:100% !important; height:100% !important; display:block; }
/* text over the canvas: laid out at full stage size, scaled by --fit (shared/stage-fit.js) */
#overlay { position:absolute; left:0; top:0; width:1140px; aspect-ratio:14/8; transform:scale(var(--fit, 1)); transform-origin:0 0; pointer-events:none; z-index:2; }
#tip { position:absolute; display:none; pointer-events:none; background:rgba(14,14,14,.95); border:1px solid #333; border-radius:4px; padding:7px 10px; font-size:15px; line-height:1.4; z-index:5; }
.tt-tab { border-collapse:collapse; font-size:14px; margin-top:3px; }
.tt-tab td { padding:0 10px 0 0; }
#capbox { min-height:96px; padding:14px 4px 4px; text-align:center; }
#capbox.in { animation:fade .45s ease; }
@keyframes fade { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:none; } }
#tabs { display:flex; gap:4px; margin-bottom:10px; flex-wrap:wrap; }
#tabs button { border:none; border-bottom:2px solid transparent; border-radius:0; background:none; color:#777; padding:6px 12px 7px; font-size:17px; }
#tabs button span { color:#444; margin-right:7px; font-size:14px; }
#tabs button.on { color:#fff; border-bottom-color:var(--blue); }
#tabs button.on span { color:var(--blue); }
#tabs button:hover { color:#ddd; border-bottom-color:#333; }
#snap { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; visibility:hidden; opacity:0; z-index:3; }
#tabs .grp { color:#555; font-size:12px; letter-spacing:1.5px; text-transform:uppercase; align-self:center; margin:0 4px 0 14px; }
#tabs .grp:first-child { margin-left:0; }
#live { position:absolute; display:none; pointer-events:none; z-index:2; font-size:15px; line-height:1.55; color:#ddd; }
#live .lv-h { color:#8a8a8a; font-size:13px; letter-spacing:.5px; margin:6px 0 2px; }
#live .lv-t { border-collapse:collapse; font-size:13.5px; width:100%; }
#live .lv-t th { color:#ddd; font-size:14.5px; line-height:1.25; font-weight:normal; text-align:left; vertical-align:bottom; padding:1px 5px 1px 0; }
#live .lv-t td { padding:1px 5px 1px 0; white-space:nowrap; }
#live .lv-t .katex { font-size:1.05em; }
#live .lv-t tr.above td { color:#555; }
#hud { position:absolute; inset:0; pointer-events:none; z-index:2; }
#hud .hud-i { position:absolute; white-space:nowrap; color:#ddd; font-size:15px; }
#hud.fadein .hud-i { animation: hudin .6s ease-out; }
@keyframes hudin { from { opacity:0 } to { opacity:1 } }
.ctl input[type=checkbox] { accent-color:#58C4DD; width:16px; height:16px; }
.ctl { display:flex; gap:18px; justify-content:center; align-items:center; flex-wrap:wrap; margin-top:10px; font-size:16px; color:#bbb; }
.ctl label { display:flex; align-items:center; gap:8px; }
.ctl input[type=range] { width:220px; accent-color:#58C4DD; }
#hp-cutv { display:inline-block; width:2.6em; }  /* fixed width, so the centered slider never shifts */
.ctl select { font-family:inherit; font-size:15px; background:#0e0e0e; color:#eee; border:1px solid #333; border-radius:4px; padding:4px 8px; }
#kick { color:#58C4DD; font-size:13px; letter-spacing:1.5px; text-transform:uppercase; min-height:16px; }
#dots .chap { display:inline-flex; flex-direction:column; align-items:center; gap:4px; margin-left:14px; }
#dots .chap-dots { display:flex; gap:6px; }
#dots .chap-name { font-size:11px; color:#555; white-space:nowrap; }
#dots .chap.cur .chap-name { color:#bbb; }
#count { color:#555; font-size:14px; margin-left:auto; }
#cap { font-size:25px; margin:3px 0 2px; color:#fff; }
#sub { font-size:17px; color:var(--mute); }
#ans { display:inline-block; margin-top:8px; font-size:17px; color:var(--green); border:1px solid #2e4a22; background:#0b1408; border-radius:3px; padding:3px 12px; }
#sbx { margin-top:8px; }
#sbinfo { display:block; margin-top:6px; font-size:16px; line-height:1.5; }
#sbstatus { margin-left:8px; color:var(--green); }
.bar { display:flex; align-items:center; gap:10px; margin-top:12px; }
button { font-family:inherit; font-size:16px; color:#eee; background:#0e0e0e; border:1px solid #333; border-radius:4px; padding:6px 15px; cursor:pointer; }
button:hover:not(:disabled) { border-color:var(--blue); color:var(--blue); }
button:disabled { opacity:.3; cursor:default; }
#next { border-color:var(--blue); color:var(--blue); }
#dots { display:flex; gap:6px; flex-wrap:wrap; }
#dots button { width:12px; height:12px; padding:0; border-radius:50%; background:#222; border:none; }
#dots button.done { background:#3c6a7a; }
#dots button.on { background:var(--yellow); }
#dots button:hover { background:var(--blue); }
@media (max-width: 600px) {  /* phones: let the header and the step bar wrap, smaller caption */
  header { flex-wrap:wrap; row-gap:2px; }
  #cap { font-size:20px; }
  #sub { font-size:15px; }
  .bar { flex-wrap:wrap; }
  #dots { flex-basis:100%; }
}
/* PORT: widget-only additions */
.d100 .wrap { padding:10px 12px 14px; }
.d100:focus-visible { outline:2px solid var(--blue); }
`;

export function shellHtml(title) {
  return `<style>${CSS}</style>
<div id="d100" class="d100" tabindex="0" role="group" aria-label="${title}">
<div class="wrap">
  <div id="stage"><img id="snap" alt=""><div id="overlay"><div id="live"></div><div id="hud"></div></div><div id="tip"></div></div>
  <div id="capbox">
    <div id="kick"></div>
    <div id="cap"></div>
    <div id="sub"></div>
    <div id="ans"></div>
    <div id="ctl"></div>
    <div id="sbx"><button id="sbiter">Iterate</button> <button id="sbreset">Reset</button><span id="sbstatus"></span><span id="sbinfo"></span></div>
  </div>
  <div class="bar">
    <button id="prev">←</button>
    <button id="replay">↻ Replay</button>
    <button id="next">Next →</button>
    <span id="count"></span><div id="dots"></div>
  </div>
</div>
</div>`;
}

// KaTeX's CSS, for the captions and the HTML tables over the canvas. PORT: the page linked a local
// copy. Here it comes from jsDelivr: once inside the shadow root, for the .katex rules, and once in
// the page's <head>, because Chrome ignores @font-face rules inside a shadow root.
const KATEX_CSS = 'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css';
export function loadKatexCss(el) {
  const link = () => Object.assign(document.createElement('link'), { rel: 'stylesheet', href: KATEX_CSS });
  el.prepend(link());
  if (!document.getElementById('d100-katex-css'))
    document.head.appendChild(Object.assign(link(), { id: 'd100-katex-css' }));
}
