// Stands in for manim-web's `import("./MathJaxBundle-*.js")` (see build.mjs and mathjax.js).
//
// With MathJax 3 on window (loaded by loadMathJax), throw: manim-web then uses window.MathJax.
// Otherwise window.MathJax is someone else's, so load manim-web's own MathJax 4 bundle from
// jsDelivr. It is the same file manim-web would import, at the version in package.json.

const BUNDLE = 'https://cdn.jsdelivr.net/npm/manim-web@0.42.0/dist/MathJaxBundle-DyBGXoNz.js';

if (window.MathJax?.tex2svg) throw new Error('using window.MathJax');
const m = await import(BUNDLE);
export const { liteAdaptor, RegisterHTMLHandler, mathjax, TeX, SVG } = m;
