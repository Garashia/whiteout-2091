/** The twelve towns, each with a map of its own. */
export const OWN = ['asahikawa', 'hakodate', 'kushiro', 'muroran', 'nemuro', 'niseko', 'obihiro', 'otaru', 'rusutsu', 'tomakomai', 'toya', 'wakkanai'];
export const region = id => import(`./${id}.js`).then(m => m.region);
