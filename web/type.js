// The two faces of the interface: the rounded letters of street signs, and the dots of
// station boards. Both are cut down to the characters used (assets/fonts/subset.py) and
// give way to the models while the city is still loading.
// The dots are fetched only when a board or a cash register first shows.
const at = file => new URL('./assets/fonts/' + file, import.meta.url);

export async function loadType() {
  document.fonts.add(new FontFace('Dots', `url(${at('dots.woff2')})`, {display: 'swap'}));
  try {
    const answer = await fetch(at('sign.woff2'), {priority: 'low'});
    if (answer.ok) document.fonts.add(await new FontFace('Sign', await answer.arrayBuffer(), {weight: '700'}).load());
  } catch (e) { console.warn('Sign lettering unavailable', e); }
}
