// The first three steps of data100-viz 05-pca-clustering's K-Means tab, with Next / Back.
// Step 3 flies the coordinates of B and of each center into the squared-distance formula.
//
// Model: {} (no settings)

import { mount } from "../lib/pca_clustering.js";

function render({ el }) {
  return mount(el, (t) => t.KMEANS_FIRST_STEPS, { title: "K-Means, step by step" });
}

export default { render };
