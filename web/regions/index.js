/** Towns with a map of their own. The others still stand in their first form, in towns.js. */
export const OWN = ['asahikawa', 'hakodate', 'kushiro', 'nemuro', 'obihiro', 'otaru', 'wakkanai'];
export const region = id => OWN.includes(id) ? import(`./${id}.js`).then(m => m.region) : import('./towns.js').then(m => m.TOWNS[id]);
