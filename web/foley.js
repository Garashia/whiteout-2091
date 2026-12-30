// Small sounds of daily life, made on the spot: no files to load.
const semis = n => 440 * 2 ** (n / 12);

export function createFoley(sound) {
  let hiss;
  const live = () => !sound.muted && sound.context?.state === 'running' ? sound.context : null;
  function noise(ctx) {
    if (hiss) return hiss;
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = hiss.getChannelData(0); let s = 1;
    for (let k = 0; k < d.length; k++) { s = (s * 16807) % 2147483647; d[k] = s / 1073741823 - 1; }
    return hiss;
  }
  /** Filtered noise: a hiss, a thump, a rustle. */
  function rush({at = 0, length = .2, from = 1000, to = from, q = 1, gain = .1, kind = 'bandpass', attack = .004} = {}) {
    const ctx = live(); if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
    s.buffer = noise(ctx); s.loop = true; f.type = kind; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + length);
    s.connect(f).connect(g).connect(ctx.destination); s.start(t, (at * 7 + from) % 1); s.stop(t + length + .02);
  }
  function note(hz, {at = 0, length = .3, gain = .05, type = 'sine', to = hz} = {}) {
    const ctx = live(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + length);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + length + .02);
  }
  const tune = (list, step, opt = {}) => list.forEach((n, k) => n !== null && note(semis(n), {at: k * step, length: step * 2.6, gain: .045, type: 'triangle', ...opt}));

  // Long sounds that follow a value: an engine, rails, surf, wind.
  function bed({from = 200, q = .7, kind = 'lowpass'} = {}) {
    let node;
    return (level, hz = from) => {
      const ctx = live(); if (!ctx) return;
      if (!node) {
        if (level < .001) return;
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = noise(ctx); s.loop = true; f.type = kind; f.Q.value = q; g.gain.value = 0;
        s.connect(f).connect(g).connect(ctx.destination); s.start(); node = {s, f, g};
      }
      node.g.gain.setTargetAtTime(level, ctx.currentTime, .15); node.f.frequency.setTargetAtTime(Math.max(30, hz), ctx.currentTime, .15);
      if (level < .001) { const old = node; node = null; setTimeout(() => { old.s.stop(); old.g.disconnect(); }, 900); }
    };
  }
  return {
    rush, note, tune, bed,
    coin() { [2093, 2637, 3136].forEach((h, k) => note(h, {at: k * .09, length: .16, gain: .025})); },
    /** A fingernail on glass. */
    press() { note(2350, {length: .09, gain: .022}); note(3520, {at: .004, length: .16, gain: .012}); rush({from: 5200, to: 3800, length: .018, gain: .035, q: .8}); },
    /** A sheet of glass drawn in, or put away again. */
    slide(away = false) { rush({from: away ? 2600 : 900, to: away ? 700 : 3400, length: away ? .16 : .26, gain: .030, q: .5, attack: away ? .02 : .10}); if (!away) { note(1568, {at: .09, length: .5, gain: .010}); note(2349, {at: .13, length: .6, gain: .008}); } },
    drop() { rush({from: 300, to: 90, length: .13, gain: .30, kind: 'lowpass'}); rush({at: .11, from: 900, to: 300, length: .10, gain: .16}); note(180, {at: .10, length: .16, gain: .06, to: 90, type: 'triangle'}); },
    open(fizz) { rush({from: 5200, to: 2400, length: .06, gain: .22}); rush({at: .05, from: 7000, to: 5000, length: fizz ? .9 : .12, gain: fizz ? .06 : .03, q: .4}); },
    sip() { rush({from: 700, to: 1500, length: .28, gain: .035, q: 3, attack: .1}); },
    bin() { rush({from: 1800, to: 700, length: .09, gain: .16}); rush({at: .13, from: 1200, to: 500, length: .12, gain: .12}); },
    snip() { rush({from: 6200, to: 4300, length: .045, gain: .11, q: 2}); rush({at: .07, from: 5200, to: 7600, length: .05, gain: .13, q: 2}); note(3900, {at: .072, length: .05, gain: .012, type: 'triangle'}); },
    page() { rush({from: 2600, to: 5200, length: .16, gain: .05, q: .6, attack: .05}); },
    cloth() { rush({from: 1500, to: 3200, length: .28, gain: .07, q: .5, attack: .12}); rush({at: .3, from: 2800, to: 1400, length: .24, gain: .05, q: .5, attack: .08}); },
    till() { note(1568, {length: .12, gain: .04}); note(2093, {at: .09, length: .5, gain: .05}); },
    good() { tune([3, 7, 10, 15], .09); },
    chime() { tune([7, 3, 5, -2, null, -2, 5, 7, 3], .24, {gain: .035}); },
    pass() { note(1976, {length: .11, gain: .05}); note(2637, {at: .1, length: .16, gain: .05}); },
    buzzer() { note(196, {length: .5, gain: .05, type: 'sawtooth'}); },
    door() { rush({from: 500, to: 2200, length: .5, gain: .06, attack: .1}); rush({at: .75, from: 260, to: 120, length: .12, gain: .2, kind: 'lowpass'}); },
    bell() { for (const k of [0, .32]) { note(1244, {at: k, length: .8, gain: .05}); note(2794, {at: k, length: .5, gain: .02}); } },
    stop() { note(988, {length: .22, gain: .05}); note(784, {at: .18, length: .5, gain: .05}); },
    /** Each destination leaves with its own few notes. */
    depart(k = 0) { const root = [3, 5, 0, 7, 2, -2, 8, 1, 10, 4, 6, -4][k % 12], shape = [[0, 4, 7, 12, 7, 12, 16], [12, 7, 9, 4, 5, 7, 12], [0, 7, 4, 9, 7, 12, 14], [7, 9, 12, 9, 14, 12, 16]][k % 4]; tune(shape.map(n => n + root), .19, {gain: .05}); }
  };
}
