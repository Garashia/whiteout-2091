// The three faces of the interface: a clear gothic for reading, a Ming face for the names of
// places, and narrow figures for prices and distances. All are cut down to the characters used
// (assets/fonts/subset.py) and give way to the models while the city is still loading.
const at = file => new URL('./assets/fonts/' + file, import.meta.url);

export async function loadType() {
  document.fonts.add(new FontFace('Num', `url(${at('num.woff2')})`, {display: 'swap', weight: '600'}));
  const load = async (name, file) => {
    const answer = await fetch(at(file), {priority: 'low'});
    if (answer.ok) document.fonts.add(await new FontFace(name, await answer.arrayBuffer(), {weight: '700'}).load());
  };
  for (const [name, file] of [['Text', 'text.woff2'], ['Title', 'title.woff2']]) await load(name, file).catch(e => console.warn('Lettering unavailable', name, e));
}
