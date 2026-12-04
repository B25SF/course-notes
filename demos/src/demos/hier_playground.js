// Hierarchical clustering playground from data100-viz 05-pca-clustering (tab "Hierarchical playground").
// Drag the points, switch the linkage, move the cut; the dendrogram and merge table follow.
//
// Model: {} (no settings)

import { mount } from "../lib/pca_clustering.js";

function render({ el }) {
  return mount(el, (t) => t.HIER_PLAY, { title: "Hierarchical clustering playground" });
}

export default { render };
