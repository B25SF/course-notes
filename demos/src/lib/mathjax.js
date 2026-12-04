// MathJax for manim-web's MathTex.
//
// manim-web normally imports its own MathJax 4 bundle (12 MB, 3.6 MB gzipped). build.mjs replaces
// that import with mathjax-stub.js, so manim-web uses a global window.MathJax instead, and
// loadMathJax() below loads that global from jsDelivr: MathJax 3 tex-svg-full, about 0.7 MB
// gzipped, the same URL manim-web itself falls back to.
//
// window.MathJax can belong to someone else: some chapters' notebook outputs load MathJax 2 there,
// and MyST's in-app navigation keeps it when the reader moves on to this chapter. Replacing it
// breaks that MathJax, so then loadMathJax() leaves it alone, and mathjax-stub.js loads manim-web's
// MathJax 4 bundle from jsDelivr instead (no global, but the full 3.6 MB).
//
// Every widget file has its own copy of this code, so the script tag (found by its id) is what
// makes the load happen once per page. Call loadMathJax() before creating any MathTex: if
// manim-web finds no usable MathJax, it starts its own load, and two loads overwrite each other.

const URL = 'https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg-full.js';
const ID = 'd100-manim-mathjax';

export function loadMathJax() {
  const w = window;
  if (w.MathJax?.tex2svg) return Promise.resolve();
  if (w.MathJax && !w.MathJax.__d100) return Promise.resolve(); // someone else's MathJax: leave it
  let s = document.getElementById(ID);
  if (!s) {
    w.MathJax = {
      __d100: true,
      tex: { packages: { '[+]': ['ams', 'newcommand', 'configmacros', 'html'] } },
      // paths inline in each SVG, as manim-web's own MathJax bundle produces them
      svg: { fontCache: 'none' },
      startup: { typeset: false },
    };
    s = document.createElement('script');
    s.id = ID;
    s.src = URL;
    s.async = true;
    s.addEventListener('load', () => (s.dataset.loaded = '1'), { once: true });
    document.head.appendChild(s);
  }
  return new Promise((resolve, reject) => {
    const ready = () => (w.MathJax?.startup?.promise ?? Promise.resolve()).then(resolve, reject);
    if (w.MathJax?.tex2svg || s.dataset.loaded) return ready();
    s.addEventListener('load', ready, { once: true });
    s.addEventListener('error', () => reject(new Error(`could not load MathJax from ${URL}`)), { once: true });
  });
}
