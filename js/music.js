// How walking becomes music, and how the music is played.
// The first half only writes notes (it also runs without a browser); the second half plays recordings.
(function (G) {
const { LEVELS, STAGE } = G, { same, at, tile, isGate, struck, golden } = G.RULES;

/* ---------- harmony ---------- */
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, 'D#': 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, Ab: 8, 'G#': 8, A: 9, Bb: 10, 'A#': 10, B: 11 };
// tri: what a strong beat may land on. col: what may pass in between. arp: what a broken chord is made of.
const KIND = {
  '': { tri: [0, 4, 7], col: [0, 2, 4, 7, 9], arp: [0, 4, 7] },
  maj7: { tri: [0, 4, 7], col: [0, 2, 4, 7, 11], arp: [0, 4, 7, 11] },
  m: { tri: [0, 3, 7], col: [0, 3, 5, 7, 10], arp: [0, 3, 7] },
  m7: { tri: [0, 3, 7], col: [0, 3, 5, 7, 10], arp: [0, 3, 7, 10] },
  7: { tri: [0, 4, 7], col: [0, 4, 7, 10], arp: [0, 4, 7, 10] },
  '7sus': { tri: [0, 5, 7], col: [0, 5, 7, 10], arp: [0, 5, 7, 10] }
};
const cache = {};
function chord(name) {
  if (cache[name]) return cache[name];
  const [, r, k, b] = /^([A-G][#b]?)(maj7|m7|m|7sus|7|)(?:\/([A-G][#b]?))?$/.exec(name), t = KIND[k], up = a => a.map(z => (z + PC[r]) % 12);
  return cache[name] = { name, root: PC[r], bass: PC[b || r], tri: up(t.tri), col: up(t.col), arp: up(t.arp) };
}
const near = (pc, to) => pc + 12 * Math.round((to - pc) / 12);

/* ---------- instruments ---------- */
// base and rise: the note of the lowest tile, and how far one tile higher goes. mel: moves by step; arp: moves through the chord.
const INS = {
  harp: { name: 'Harp', base: 57, rise: 2.1, way: 'arp', gain: .92, pan: -.28, ring: 2.4, off: .5 },
  glock: { name: 'Glockenspiel', base: 77, rise: 1.6, way: 'mel', gain: .46, pan: .3, ring: 1.9, off: .5 },
  marimba: { name: 'Marimba', base: 50, rise: 2.1, way: 'arp', gain: .95, pan: -.08, ring: 1.3, off: .3 },
  violin: { name: 'Plucked violins', base: 60, rise: 1.9, way: 'mel', gain: .8, pan: -.5, ring: 1.1, off: .25 },
  cello: { name: 'Plucked cellos', base: 41, rise: 1.6, way: 'mel', gain: .95, pan: .45, ring: 1.6, off: .3 },
  bass: { base: 34, gain: .5, pan: .2, ring: 2.2, off: .3 },
  bells: { base: 79, gain: .5, pan: 0, ring: 4.6, off: .6 },
  fx: { gain: .5, pan: .1, ring: 3, off: .5 }
};
const PLAY = ['harp', 'glock', 'marimba', 'violin', 'cello'];

// Right is one higher, toward the back is two higher, folded so that no path runs out of range.
function rise(L, p) { const h = L.m.length; if (L.free) return p[0] + h - 1 - p[1]; const d = (p[0] + (h - 1 - p[1]) * 2) % 24; return d > 12 ? 24 - d : d }
const jitter = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) - .5 };

// The notes of every self, step by step, over `loops` times through. Reading it one step longer never
// changes what came before, so what you hear while walking is what you hear when it is played back.
function parts(l, E, who, chords, loops = 2) {
  const L = LEVELS[l], T = L.T, bar = 2 * T / L.ch.split(' ').length, taken = [], out = [], n = E.filter(Boolean).length, level = 1 / Math.pow(Math.max(1, n), .4);
  E.forEach((p, i) => {
    if (!p) return;
    const k = who(i), I = INS[k]; let last = null, was = null, own = null;
    for (let s = 0; s < T * loops; s++) {
      const z = s % T; if (loops === 1 && z + 1 >= p.length) break;
      if (!z) { was = rise(L, p[0]); last = null }
      const q = at(p, z + 1), o = at(p, z), beat = s % bar, c = chords[Math.floor(s / bar) % chords.length], moved = !same(q, o), up = rise(L, q);
      const strong = beat === 0 || (bar === 4 && beat === 2), here = taken[s] = taken[s] || [];
      if (moved || own === null) {
        const aim = I.base + up * I.rise, pool = strong ? c.tri : I.way === 'arp' ? c.arp : c.col;
        const clash = v => here.some(w => { const d = Math.abs(w - v); return d === 1 || d === 2 || d === 13 || d === 0 });
        const pick = pcs => { const a = []; for (const pc of pcs) for (let v = near(pc, aim) - 12; v <= aim + 13; v += 12) a.push(v);
          // keep the shape of the path: higher tiles sound higher than the step before
          const cost = v => Math.abs(v - aim) + (last !== null && moved && ((up > was && v <= last) || (up < was && v >= last)) ? 6 : 0) + (clash(v) ? 9 : 0);
          return a.sort((x, y) => cost(x) - cost(y))[0] };
        own = pick(pool); if (clash(own)) { const alt = pick(c.tri); if (!clash(alt)) own = alt }
      }
      was = up;
      if (moved) {
        last = own; here.push(own);
        const g = (beat === 0 ? .8 : strong ? .66 : .52) * (.86 + .14 * Math.sin(Math.PI * (z + 1) / T));
        out.push({ b: s, i, k, n: own, g: g * level, tile: q });
        const t = tile(L, ...q);
        if (isGate(t)) [0, 1, 2].forEach(j => out.push({ b: s + .12 + j * .16, i, k: 'harp', n: near(c.tri[j], 70 + j * 5), g: .17, tile: q }));
        if (t === '*') out.push({ b: s, i, k: 'glock', n: near(c.tri[0], 86), g: .4, tile: q });
      } else if (beat === 0 && tile(L, ...q) !== 'G' && (loops === 1 || z + 1 < T)) {
        // someone who stands and waits keeps quietly sounding, once a bar
        const v = c.tri.map(pc => near(pc, last ?? own)).sort((x, y) => Math.abs(x - (last ?? own)) - Math.abs(y - (last ?? own)))[0];
        here.push(v); out.push({ b: s, i, k, n: v, g: .3 * level, tile: q, wait: 1 });
      }
    }
  });
  const whole = E.filter(Boolean);
  for (let s = 0; s < T * loops; s++) if (struck(L, whole, s % T + 1)) out.push({ b: s, k: 'bells', n: near(chords[Math.floor(s / bar) % chords.length].root, 84), g: .5 });
  return out;
}
const chordsOf = l => LEVELS[l].ch.split(' ').map(chord);

/* ---------- the arrangement ---------- */
const stepTime = l => LEVELS[l].T % 12 ? .335 : .3;      // levels of 12 steps are waltzes, and a little quicker

// list: [{ l: level, E: selves }]. Alone, a passage is played twice and comes to rest.
// whole: every passage in one piece, from a D minor dusk to a D major morning, without a gap.
function compose(list, whole, who) {
  const ev = [], segs = [], len = []; let b = 0;
  const put = (at, k, n, g, more) => ev.push({ b: at, k, n, g, ...more });
  const grow = (n, t) => { for (let i = 0; i < n; i++) len.push(typeof t === 'function' ? t(i) : t) };
  // a broken chord on the harp, in open position so that it stays clear
  const open = c => { const r = near(c.bass, 47), f = c.arp.map(pc => { let v = near(pc, 56); while (v <= r + 4) v += 12; return v }).sort((x, y) => x - y); return [r, ...f] };
  const harp = (at, c, bar, g) => { const o = open(c), a = bar === 3 ? [o[0], o[2], o[1] + 12] : [o[0], o[2], o[1] + 12, o[3] ? o[3] : o[2]];
    a.forEach((n, j) => put(at + j, 'harp', n, g * (j ? .72 : 1))) };
  const roll = (at, ns, g, gap = .13) => ns.forEach((n, j) => put(at + j * gap, 'harp', n, g * (.8 + .05 * j)));
  const free = used => ['violin', 'marimba', 'cello'].find(k => !used.includes(k)) || 'violin';

  if (whole) {                                            // the box is opened: a few notes before anyone walks
    const c = chordsOf(list[0].l)[0]; segs.push({ b, l: list[0].l, T: 0, n: 8 });
    [0, 2, 4, 5, 6, 7].forEach((s, j) => put(b + s, 'glock', near(c.tri[[2, 0, 1, 2, 1, 0][j]], 88 - j), .2 + .02 * j));
    put(b, 'harp', near(c.bass, 50), .3); put(b + 4, 'harp', near(c.tri[2], 57), .26); grow(8, i => .36 + (i === 7 ? .05 : 0)); b += 8;
  }
  list.forEach((it, si) => {
    const L = LEVELS[it.l], T = L.T, n = 2 * T, cs = chordsOf(it.l), bar = n / cs.length, next = list[si + 1], last = !next, step = stepTime(it.l);
    const f = list.length > 1 ? si / (list.length - 1) : .4, x = whole ? .45 + .55 * f : .62, used = it.E.map((_, i) => who(i, it.l)), gold = golden(L, it.E, 99);
    if (next && next.l !== it.l + 1) { const r = Object.keys(PC).find(k => PC[k] === (chordsOf(next.l)[0].root + 7) % 12); cs[cs.length - 1] = chord(r + '7') }
    segs.push({ b, l: it.l, T, n });
    parts(it.l, it.E, i => who(i, it.l), cs).forEach(e => ev.push({ ...e, b: b + e.b, l: it.l, g: e.g * (whole ? .82 + .18 * f : 1) }));
    cs.forEach((c, j) => {
      const at = b + j * bar, second = j >= cs.length / 2, low = near(c.bass, 38);
      put(at, 'bass', low < 33 ? low + 12 : low, .34 + .2 * x);
      if (gold || (whole && last)) harp(at, c, bar, (second ? .25 : .2) * (.7 + .5 * x));
      else if (second || whole) {                         // otherwise two soft plucks after the bass, like a small waltz
        const k = free(used), hi = c.tri.map(pc => near(pc, k === 'cello' ? 55 : 63)).sort((p, q) => p - q);
        (bar === 3 ? [1, 2] : [2]).forEach(s => hi.slice(-2).forEach((v, z) => put(at + s + z * .05, k, v, (second ? .15 : .11) * (.6 + .6 * x))));
      }
    });
    // the second time, the lid is open: the last of you is doubled high up, on the strong beats only
    if (!used.includes('glock')) ev.filter(e => e.i === it.E.length - 1 && e.b >= b + T && !e.wait && e.k === used[e.i] && (e.b - b) % bar === 0)
      .forEach(e => { let v = e.n; while (v < 79) v += 12; put(e.b, 'glock', v, .16 + .08 * x) });
    // whoever finished the passage before is still heard, far away
    if (whole && si) { const p = list[si - 1], P = LEVELS[p.l], s = p.E[p.E.length - 1]; for (let t = 0; t < Math.min(T, P.T); t += bar)
      if (!same(at(s, t + 1), at(s, t))) { const c = cs[Math.floor(t / bar)]; put(b + t + bar / 2, 'glock', near(c.tri[rise(P, at(s, t + 1)) % 3], 86), .13) } }
    grow(n, s => step * (s >= n - 3 && (last || !whole) ? 1 + .1 * (s - n + 4) : s === n - 1 ? 1.12 : 1)); b += n;
    if (!last) return;
    const c = chord(L.end);
    if (!whole) {
      const up = [near(c.root, 48), near(c.tri[2], 55), near(c.tri[0], 60), near(c.tri[1], 64), near(c.tri[2], 67), near(c.tri[0], 72)].sort((p, q) => p - q);
      segs.push({ b, l: it.l, T: 0, n: 5, end: 1 }); put(b, 'bass', near(c.root, 38), .46); roll(b, up, .34); put(b + .9, 'glock', near(c.tri[1], 88), .24); grow(5, .4); b += 5;
      return;
    }
    // the ending: everyone, then only the very first walk home, slower and slower as the spring runs down
    segs.push({ b, l: it.l, T: 0, n: 40, end: 1 });
    const four = { 2: 'D Gmaj7 D/F# Em7' }[c.root] || L.end + ' ' + L.end + ' ' + L.end + ' ' + L.end;
    four.split(' ').map(chord).forEach((d, j) => { const at = b + j * 4; put(at, 'bass', near(d.bass, 38), .55); harp(at, d, 4, .34);
      [0, 2].forEach(s => { put(at + s, 'marimba', near(d.tri[s ? 1 : 0], 62), .34); put(at + s, 'violin', near(d.tri[s ? 2 : 1], 72 + j), .4); put(at + s, 'cello', near(d.tri[2], 52), .32) });
      put(at, 'glock', near(d.tri[(j + 1) % 3], 86 + j), .3) });
    grow(16, i => .335 + .004 * i); b += 16;
    const a = list[0], A = LEVELS[a.l], w = a.E[a.E.length - 1], theme = []; for (let s = 1; s <= A.T; s++) if (!same(at(w, s), at(w, s - 1))) theme.push(rise(A, at(w, s)));
    const tail = theme.slice(-7), song = [chord(c.root === 2 ? 'A7sus' : L.end), c]; let was = null;
    put(b, 'bass', near(song[0].bass, 38), .36); roll(b, song[0].tri.map((pc, j) => near(pc, 52 + j * 5)), .2);
    tail.forEach((r, j) => { const d = song[j >= tail.length - 2 ? 1 : 0]; let v = d.col.map(pc => near(pc, 79 + r * 1.2)).sort((p, q) => Math.abs(p - 79 - r * 1.2) - Math.abs(q - 79 - r * 1.2))[0];
      if (j === tail.length - 1) v = near(c.root, 86); else if (v === was) v = d.col.map(pc => near(pc, v + 3)).filter(z => z > v).sort((p, q) => p - q)[0] || v;
      was = v; put(b + j * 2, 'glock', v, .34 - .02 * j) });
    grow(tail.length * 2, i => .3 * Math.pow(1.085, i)); b += tail.length * 2;
    put(b - 2, 'bass', near(c.root, 38), .34); put(b, 'harp', near(c.root, 50), .3); put(b + .5, 'harp', near(c.tri[2], 57), .26); put(b + 1, 'harp', near(c.tri[1], 66), .26); put(b + 1.6, 'harp', near(c.root, 74), .24); put(b + 3, 'glock', near(c.root, 98), .16);
    grow(8, .5); b += 8;
  });
  const clock = [0]; len.forEach((d, i) => clock.push(clock[i] + d));
  const tm = q => { const i = Math.max(0, Math.min(len.length - 1, Math.floor(q))); return clock[i] + (q - i) * len[i] };
  const beat = t => { if (t <= 0) return t / len[0]; let lo = 0, hi = len.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; clock[m] <= t ? lo = m : hi = m } return lo + (t - clock[lo]) / len[lo] };
  // nobody plays exactly on the grid, and a chord is never struck by one hand
  ev.forEach((e, j) => { e.t = Math.max(0, tm(e.b) + jitter(e.b, j) * .014); e.g *= 1 + jitter(j, e.b) * .12 });
  ev.sort((p, q) => p.t - q.t);
  return { ev, segs, len: b, tm, beat, dur: clock[clock.length - 1] + 2.6 };
}
// What self i sounds at step n while walking: the same notes the arrangement will use, and nothing else.
function stepNotes(l, E, who, n) { return parts(l, E, who, chordsOf(l).slice(0, chordsOf(l).length / 2), 1).filter(e => Math.floor(e.b) === n - 1).map(e => ({ ...e, d: (e.b - n + 1) * stepTime(l) })) }

/* ---------- playing ---------- */
const BUF = {}; let ready = null, count = 0, done = false;
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer };
// Unpack every recording once. An offline context may do this before the first tap.
function load() {
  return ready = ready || (async () => {
    if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r));   // the recordings arrive as scripts
    const ctx = new OfflineAudioContext(1, 64, 44100), jobs = [];
    for (const [k, set] of Object.entries(window.SND || {})) { BUF[k] = []; for (const [n, data] of set.notes) {
      jobs.push(ctx.decodeAudioData(bytes(data)).then(buf => {
        const d = buf.getChannelData(0); let top = 0, on = 0; for (let i = 0; i < d.length; i += 3) top = Math.max(top, Math.abs(d[i]));
        while (on < d.length && Math.abs(d[on]) < top * .05) on++;            // where the note really begins, so everything lands together
        BUF[k].push({ n, buf, on: Math.max(0, on / buf.sampleRate - .003), gain: set.gain }); count++;
      }).catch(() => {})) } }
    await Promise.all(jobs); done = true; return count > 0;
  })();
}
// A room for the instruments: a few early walls, then a tail that gets darker as it fades.
function room(ctx) {
  const R = ctx.sampleRate, n = R * 3.1 | 0, b = ctx.createBuffer(2, n, R);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0, z = 0; for (let i = 0; i < n; i++) { const u = i / n, a = .5 * Math.pow(1 - u, 1.6) + .035; y += a * ((Math.random() * 2 - 1) - y); z += .02 * (y - z);
      d[i] = (y - z) * Math.exp(-5.2 * u) * Math.min(1, i / (R * .03)) * .9 }
    [[.011, .5], [.019, .38], [.027, .33], [.041, .24], [.058, .17]].forEach(([t, g], j) => { d[((t + (c ? .0023 : 0) * (j % 2 ? 1 : -1)) * R) | 0] += g * (j % 2 ? -1 : 1) }) }
  return b;
}
function rig(ctx) {
  const mix = ctx.createGain(), wet = ctx.createGain(), cut = ctx.createBiquadFilter(), hall = ctx.createConvolver(), soft = ctx.createBiquadFilter(), lim = ctx.createDynamicsCompressor(), out = ctx.createGain();
  mix.gain.value = 1.9; wet.gain.value = .42; cut.type = 'highpass'; cut.frequency.value = 190; soft.type = 'highshelf'; soft.frequency.value = 4200; soft.gain.value = -3;
  lim.threshold.value = -7; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = .003; lim.release.value = .18; hall.buffer = room(ctx);
  wet.connect(cut); cut.connect(hall); hall.connect(mix); mix.connect(soft); soft.connect(lim); lim.connect(out); out.connect(ctx.destination);
  // one group of notes that can be faded out together
  const group = () => { const d = ctx.createGain(), w = ctx.createGain(); d.connect(mix); w.connect(wet); return { d, w, seat: {}, stop(s = .25) { for (const z of [d, w]) z.gain.setTargetAtTime(0, ctx.currentTime, s); setTimeout(() => { d.disconnect(); w.disconnect() }, s * 6000 + 200) } } };
  const seat = (B, k) => B.seat[k] || (B.seat[k] = (() => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = INS[k].pan; p.connect(B.d); p.connect(B.w); return p })());
  let turn = 0;
  const note = (B, e, t) => {
    const I = INS[e.k], set = BUF[e.k]; if (!set || !set.length) return;
    let pick; if (e.k === 'fx') pick = set.find(z => z.n === e.n); else { const d = Math.min(...set.map(z => Math.abs(z.n - e.n))), c = set.filter(z => Math.abs(z.n - e.n) < d + .4); pick = c[turn++ % c.length] }
    if (!pick) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), rate = e.k === 'fx' ? 1 : Math.pow(2, (e.n - pick.n) / 12), ring = Math.min(I.ring, (pick.buf.duration - pick.on) / rate), g = e.g * I.gain * pick.gain;
    s.buffer = pick.buf; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = 2200 + 9000 * Math.min(1, e.g * 1.3); f.Q.value = .3;   // softer notes are also darker
    v.gain.setValueAtTime(g, t); v.gain.setValueAtTime(g, t + ring * .55); v.gain.setTargetAtTime(0, t + ring * .55, I.off);
    s.connect(f); f.connect(v); v.connect(seat(B, e.k)); s.start(t, pick.on); s.stop(t + ring + I.off * 2);
  };
  return { ctx, out, group, note };
}
// The whole piece as a WAV file
async function wav(song, rate = 44100, level) {
  await load(); const o = new OfflineAudioContext(2, Math.ceil(song.dur * rate), rate), q = rig(o), B = q.group(); song.ev.forEach(e => q.note(B, e, e.t + .05));
  const a = await o.startRendering(), l = a.getChannelData(0), r = a.getChannelData(1), n = a.length, d = new DataView(new ArrayBuffer(44 + n * 4)), w = (p, t) => [...t].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 4, true);
  let top = 1e-6; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); const k = (level || Math.min(2.5, .89 / top)) * 32767;
  for (let i = 0; i < n; i++) { d.setInt16(44 + i * 4, l[i] * k, true); d.setInt16(46 + i * 4, r[i] * k, true) }
  return new Blob([d], { type: 'audio/wav' });
}
const order = i => i === STAGE ? 10.5 : i;                // the open stage comes just before the finale
G.MUSIC = { INS, PLAY, chord, near, rise, compose, parts, chordsOf, stepNotes, stepTime, load, loaded: () => done, rig, wav, order };
})(typeof window === 'undefined' ? globalThis : window);
