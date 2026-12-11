// Postcard layers: Designer's 5x4 variant SVGs, stacked in z-order (1200x800, in register).
export const LAYER_FILES = [
  ['sky-dawn', 'sky-midday', 'sky-dusk', 'sky-night'],
  ['sunmoon-sun', 'sunmoon-lowsun', 'sunmoon-moon', 'sunmoon-none'],
  ['far-blue', 'far-sage', 'far-plum', 'far-mist'],
  ['near-meadow', 'near-pine', 'near-sand', 'near-heather'],
  ['fore-lake', 'fore-reeds', 'fore-path', 'fore-cottage'],
];
export const layerUrls = (state) => state.map((v, i) => `/art/break/postcard/${LAYER_FILES[i][v]}.svg`);
export const renderScene = (state) => `<div class="stack" role="img">${layerUrls(state).map((u) => `<img src="${u}" alt="" width="1200" height="800" decoding="async">`).join('')}</div>`;
