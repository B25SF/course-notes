// K-Means playground from data100-viz 05-pca-clustering (tab "K-Means playground").
// Drag the centers or the points, press Iterate until it converges; the inertia is shown below.
//
// Model: {} (no settings)

import { mount } from "../lib/pca_clustering.js";

function render({ el }) {
  return mount(el, (t) => t.KMEANS_PLAY, { title: "K-Means playground" });
}

export default { render };
