// How walking becomes music, and how the music is played.
// The first half only writes notes (it also runs without a browser); the second half plays recordings.
(function (G) {
const { LEVELS, STAGE } = G, { same, at, tile, isGate, struck, golden } = G.RULES;

/* ---------- harmony ---------- */
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, 'D#': 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, Ab: 8, 'G#': 8, A: 9, Bb: 10, 'A#': 10, B: 11 };
// tri: the chord itself. on: what a strong beat may land on, if that is something else. col: what may pass in between. arp: what a broken chord is made of. pad: what is held above the bass.
const KIND = {
  '': { tri: [0, 4, 7], col: [0, 2, 4, 7, 9], arp: [0, 4, 7], pad: [0, 4, 7] },
  maj7: { tri: [0, 4, 7], on: [4, 7, 11], col: [2, 4, 7, 9, 11], arp: [4, 7, 11], pad: [4, 7, 11] },
  m: { tri: [0, 3, 7], col: [0, 3, 5, 7, 10], arp: [0, 3, 7], pad: [0, 3, 7] },
  m7: { tri: [0, 3, 7], col: [0, 3, 5, 7, 10], arp: [0, 3, 7, 10], pad: [3, 7, 10] },
  7: { tri: [0, 4, 7], col: [0, 4, 7, 10], arp: [0, 4, 7, 10], pad: [4, 7, 10] },
  '7sus': { tri: [0, 5, 7], col: [0, 2, 5, 7, 10], arp: [0, 5, 7, 10], pad: [5, 7, 10] }
};
const made = {};
function chord(name) {
  if (made[name]) return made[name];
  const [, r, k, b] = /^([A-G][#b]?)(maj7|m7|m|7sus|7|)(?:\/([A-G][#b]?))?$/.exec(name), t = KIND[k], up = a => a.map(z => (z + PC[r]) % 12);
  return made[name] = { name, minor: k[0] === 'm' && k !== 'maj7', root: PC[r], bass: PC[b || r], tri: up(t.tri), col: up(t.col), arp: up(t.arp), pad: up(t.pad), on: up(t.on || t.tri) };
}
const lift = (c, k) => { const f = z => (z + k + 24) % 12; return { ...c, name: c.name + k, root: f(c.root), bass: f(c.bass), tri: c.tri.map(f), col: c.col.map(f), arp: c.arp.map(f), pad: c.pad.map(f), on: c.on.map(f) } };
const near = (pc, to) => pc + 12 * Math.round((to - pc) / 12);
const chordsOf = l => LEVELS[l].ch.split(' ').map(chord);
const barOf = l => 2 * LEVELS[l].T / chordsOf(l).length;          // three or four steps

// A broken chord in open position: the bass, then chord tones from a fifth above it
function ladder(c) { const r = near(c.bass, 47), o = [r]; for (let v = r + 6; o.length < 6; v++) if (c.arp.includes(v % 12)) o.push(v); return o }
// Three held voices, each moving as little as it can from chord to chord
function voicings(cs) {
  const ORDER = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], HOME = [53, 60, 67]; let was = HOME;
  return cs.map(c => { let best = null; for (const o of ORDER) { const v = o.map((j, i) => near(c.pad[j], was[i])), cost = v.reduce((s, n, i) => s + Math.abs(n - was[i]) + Math.max(0, Math.abs(n - HOME[i]) - 4) * 1.5, 0) + (new Set(v).size < 3 ? 40 : 0) + (v.some(n => Math.abs(n - near(c.bass, 47)) < 3) ? 12 : 0) + (v[1] - v[0] < 3 || v[2] - v[1] < 3 ? 5 : 0); if (!best || cost < best.cost) best = { v, cost } } return was = best.v.slice().sort((a, b) => a - b) });
}
// 'A5/ G5/ F5 C5_2 | D5_3 | E5' becomes [{ b, n, d }], with the arrival after the last bar line kept apart
const sung = {};
function tune(text) {
  if (sung[text]) return sung[text]; let b = 0; const o = [];
  for (const w of text.split(' ')) { if (w === '|') continue; const [, r, h, z] = /^(?:([A-G][#b]?)(\d)|\.)(\/|_\d+)?$/.exec(w), d = z === '/' ? .5 : z ? +z.slice(1) : 1; if (r) o.push({ b, d, n: PC[r] + 12 * (+h + 1) }); b += d }
  const last = o.pop(); return sung[text] = { notes: o, last: last.n, len: b - last.d };
}

/* ---------- instruments ---------- */
// base and rise: the note of the lowest tile, and how far one tile higher goes, always between lo and hi. mel: moves by step; arp: moves through the chord.
const INS = {
  harp: { name: 'Harp', lo: 45, hi: 93, base: 57, rise: 2.1, way: 'arp', gain: .92, pan: -.28, ring: 2.8, off: .5 },
  glock: { name: 'Glockenspiel', lo: 77, hi: 101, base: 78, rise: 1.6, way: 'mel', gain: .42, pan: .3, ring: 1.9, off: .5 },
  marimba: { name: 'Marimba', lo: 45, hi: 88, base: 50, rise: 2.1, way: 'arp', gain: .95, pan: -.08, ring: 1.3, off: .3 },
  violin: { name: 'Plucked violins', lo: 55, hi: 88, base: 60, rise: 1.9, way: 'mel', gain: .8, pan: -.45, ring: 1.1, off: .25 },
  cello: { name: 'Plucked cellos', lo: 36, hi: 70, base: 41, rise: 1.6, way: 'mel', gain: .95, pan: .42, ring: 1.6, off: .3 },
  chime: { name: 'Hand chimes', lo: 64, hi: 94, base: 69, rise: 1.6, way: 'mel', gain: .5, pan: .14, ring: 3.2, off: .7 },
  bass: { base: 34, gain: .5, pan: .2, ring: 2.2, off: .3 },
  strings: { base: 53, gain: .5, pan: 0, off: .45 }
};
const PLAY = ['harp', 'glock', 'marimba', 'violin', 'cello', 'chime'];

// Right is one higher, toward the back is two higher, folded so that no path runs out of range.
function rise(L, p) { const h = L.m.length; if (L.free) return p[0] + h - 1 - p[1]; const d = (p[0] + (h - 1 - p[1]) * 2) % 24; return d > 12 ? 24 - d : d }
const jitter = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) - .5 };

/* ---------- the notes of everyone who walks ---------- */
// Step by step, over `loops` times through. Reading it one step longer never changes what came before,
// so what you hear while walking is what you hear when it is played back.
function parts(l, E, who, cs, loops = 2) {
  const L = LEVELS[l], T = L.T, bar = barOf(l), taken = [], out = [], n = E.filter(Boolean).length, level = 1 / Math.pow(Math.max(1, n), .4), held = voicings(cs), song = tune(L.tune).notes;
  // what already sounds at step s: the held chord, the harp, and the tune the second time
  const around = s => { const j = Math.floor(s / bar) % cs.length, z = s - T; return { still: held[j].concat(ladder(cs[j])), sung: z < 0 ? [] : song.filter(m => m.b < z + 1 && m.b + m.d > z).map(m => m.n) } };
  E.forEach((p, i) => {
    if (!p) return;
    const k = who(i), I = INS[k]; let last = null, was = null, own = null;
    for (let s = 0; s < T * loops; s++) {
      const z = s % T; if (loops === 1 && z + 1 >= p.length) break;
      if (!z) { was = rise(L, p[0]); last = null }
      const q = at(p, z + 1), o = at(p, z), beat = s % bar, c = cs[Math.floor(s / bar) % cs.length], moved = !same(q, o), up = rise(L, q);
      const strong = beat === 0 || (bar === 4 && beat === 2), here = taken[s] = taken[s] || [];
      if (moved || own === null) {
        const aim = I.base + up * I.rise, pool = strong ? c.on : I.way === 'arp' ? c.arp : c.col, { still, sung } = around(s);
        const clash = v => here.some(w => { const d = Math.abs(w - v); return d === 1 || d === 2 || d === 13 || d === 0 }), rub = v => still.filter(w => Math.abs(w - v) === 1 || v - w === 13).length * 3 + sung.filter(w => [1, 2, 13].includes(Math.abs(w - v))).length * 7;
        const pick = pcs => { const a = []; for (const pc of pcs) for (let v = near(pc, aim) - 12; v <= aim + 19; v += 12) if (v >= I.lo && v <= I.hi) a.push(v);
          // keep the shape of the path: higher tiles sound higher than the step before
          const cost = v => Math.abs(v - aim) + (last !== null && moved && ((up > was && v <= last) || (up < was && v >= last)) ? 6 : 0) + (clash(v) ? 9 : 0) + rub(v);
          return a.sort((x, y) => cost(x) - cost(y))[0] };
        own = pick(pool); if (clash(own)) { const alt = pick(c.on); if (!clash(alt)) own = alt }
      }
      was = up;
      if (moved) {
        last = own; here.push(own);
        const g = (beat === 0 ? .84 : strong ? .7 : .56) * (.84 + .16 * Math.sin(Math.PI * (z + 1) / T)) * level;
        out.push({ b: s, i, k, n: own, g, tile: q });
        if (s >= T && strong && I.way === 'arp') { const v = c.tri.map(pc => near(pc, own + 5)).filter(v => v !== own).sort((x, y) => Math.abs(x - own - 5) - Math.abs(y - own - 5))[0]; out.push({ b: s + .5, i, k, n: v, g: g * .36, tile: q }) }   // the second time, hands are loose
        const t = tile(L, ...q);
        if (isGate(t)) [0, 1, 2].forEach(j => out.push({ b: s + .1 + j * .13, i, k: 'harp', n: near(c.on[j], 70 + j * 5), g: .16, tile: q }));
        if (t === '*') out.push({ b: s, i, k: 'chime', n: near(own % 12, 79), g: .34, tile: q, bell: 1 });
      } else if (beat === 0 && tile(L, ...q) !== 'G' && (loops === 1 || z + 1 < T)) {
        // someone who stands and waits keeps quietly sounding, once a bar
        const v = c.on.map(pc => near(pc, last ?? own)).sort((x, y) => Math.abs(x - (last ?? own)) - Math.abs(y - (last ?? own)))[0];
        here.push(v); out.push({ b: s, i, k, n: v, g: .28 * level, tile: q, wait: 1 });
      }
    }
  });
  const whole = E.filter(Boolean);
  for (let s = 0; s < T * loops; s++) if (struck(L, whole, s % T + 1)) { const c = cs[Math.floor(s / bar) % cs.length]; [[c.root, 69], [c.tri[2], 76], [c.root, 81]].forEach(([pc, v], j) => out.push({ b: s, k: 'chime', n: near(pc, v), g: .62 - .1 * j })) }
  return out;
}

/* ---------- everyone else ---------- */
// The accompaniment of one passage, twice through. o: used, the instruments of those who walk; gold, whether
// the harp is awake; x, how far the night has gone (0 to 1).
function backing(l, cs, o) {
  const L = LEVELS[l], T = L.T, bar = barOf(l), half = cs.length / 2, tex = L.tex.split('|').map(t => t.split(' ')), ev = [], x = o.x, chords = voicings(cs); let guide = 74;
  const put = (b, k, n, g, more) => ev.push({ b, k, n, g, ...more }), free = list => list.find(k => !o.used.includes(k));
  cs.forEach((c, j) => {
    const b = j * bar, second = j >= half, has = k => tex[+second].includes(k), v = chords[j], lad = ladder(c);
    if (has('s')) v.forEach((n, i) => { const old = ev.find(e => e.k === 'strings' && e.n === n && Math.abs(e.b + e.hold - b) < .01); if (old) old.hold += bar; else put(b, 'strings', n, (second ? .36 : .27) * (.65 + .5 * x) * (i === 2 ? .8 : 1), { hold: bar }) });
    const low = near(c.bass, 38); if (has('b')) { put(b, 'bass', low, .4 + .16 * x); if (second && bar === 4) put(b + 2, 'bass', near(c.tri[2], low + 4), .24 + .1 * x) }
    if (o.gold) (bar === 3 ? [0, 1, 2, 3, 4, 2] : [0, 1, 2, 3, 4, 3, 2, 1]).forEach((r, i) => put(b + i / 2, 'harp', lad[r], (i ? i % 2 ? .13 : .16 : .24) * (.75 + .45 * x) * (second ? 1.1 : 1)));
    else if (has('h')) (bar === 3 ? [0, 2, 3] : [0, 2, 4, 3]).forEach((r, i) => put(b + i, 'harp', lad[r], (i ? .15 : .22) * (.75 + .45 * x)));
    if (has('d')) { const k = free(['violin', 'cello']) || 'violin', h = c.pad.map(pc => near(pc, k === 'cello' ? 55 : 65)).sort((p, q) => p - q); (bar === 3 ? [1, 2] : [1, 3]).forEach((s, i) => h.slice(-2).forEach((n, z) => put(b + s + z * .04, k, n, (second ? .17 : .14) * (.7 + .5 * x) * (i ? .85 : 1)))) }
    if (has('m')) { const k = free(['marimba', 'cello']); if (k) for (let s = 0; s < bar; s++) put(b + s + .5, k, near(c.tri[s % 2 ? 1 : 2], k === 'cello' ? 52 : 60), .15 * (.7 + .5 * x)) }
    if (has('c')) { guide = c.pad.map(pc => near(pc, guide)).sort((p, q) => Math.abs(p - guide) + Math.abs(p - 75) * .3 - Math.abs(q - guide) - Math.abs(q - 75) * .3)[0]; put(b, 'chime', guide, (second ? .2 : .26) * (.7 + .5 * x)) }
  });
  if (tex[1].includes('t')) sing(tune(L.tune).notes.filter(m => !o.cut || m.b < T - bar), T, bar, .8 + .2 * x, (b, k, n, g) => put(b, k, n, g, { tune: 1 }), tex[1].includes('v') ? b => cs[Math.floor(b / bar)] : null);
  return ev;
}
// The tune is one voice made of three: a harp string, a chime that carries it on, and a glint of glockenspiel an octave up.
function sing(notes, from, bar, g, put, below) {
  notes.forEach(m => { const b = from + m.b, a = g * (m.b % bar === 0 ? 1 : m.d < 1 ? .74 : .86); put(b, 'harp', m.n, .56 * a); put(b, 'chime', m.n, (m.d < 1 ? .2 : .42) * a); put(b, 'glock', m.n + (m.n < 88 ? 12 : 0), .24 * a);
    if (below && m.d >= 1) { const v = below(b).on.map(pc => near(pc, m.n - 6)).filter(v => m.n - v > 2).sort((p, q) => q - p)[0]; if (v) put(b, 'violin', v, .3 * a) } });
}

/* ---------- the arrangement ---------- */
// list: [{ l: level, E: selves }]. Alone, a passage is played twice and comes to rest.
// whole: every passage in one piece, from a D minor dusk to a D major morning, without a gap.
function compose(list, whole, who) {
  const ev = [], segs = [], len = []; let b = 0;
  const put = (at, k, n, g, more) => ev.push({ b: at, k, n, g, ...more });
  const grow = (n, t) => { for (let i = 0; i < n; i++) len.push(typeof t === 'function' ? t(i) : t) };
  const roll = (at, ns, g, gap = .12) => ns.forEach((n, j) => put(at + j * gap, 'harp', n, g * (.78 + .05 * j)));
  // the five notes everything grows from, on any root
  const motto = (at, root, minor, g, up = minor ? 8 : 9) => [[0, minor ? 15 : 16], [.5, 14], [1, 12], [2, 7], [4, up]].forEach(([s, d]) => { const n = root + d; put(at + s, 'chime', n, g); put(at + s, 'glock', n, g * .45); put(at + s, 'harp', n, g * .7) });

  if (whole) {                                            // the box is opened: five notes, before anyone walks
    const c = chordsOf(list[0].l)[0]; segs.push({ b, l: list[0].l, T: 0, n: 8 }); motto(b, near(c.root, 74), c.minor, .34);
    voicings([c])[0].forEach(n => put(b + 3, 'strings', n, .14, { hold: 5 })); put(b + 4, 'bass', near(c.bass, 38), .3); grow(8, i => .5 + (i === 7 ? .06 : 0)); b += 8;
  }
  list.forEach((it, si) => {
    const L = LEVELS[it.l], T = L.T, n = 2 * T, cs = chordsOf(it.l), bar = barOf(it.l), next = list[si + 1], last = !next, tail = tune(L.tune).last;
    const f = list.length > 1 ? si / (list.length - 1) : .5, x = whole ? .3 + .7 * f : .7, used = it.E.map((_, i) => who(i, it.l)), gold = !!L.free || golden(L, it.E, 99), cut = next && next.l !== it.l + 1 && it.l !== STAGE && next.l !== STAGE;
    if (cut) { const r = Object.keys(PC).find(k => PC[k] === (chordsOf(next.l)[0].root + 7) % 12); cs[cs.length - 1] = chord(r + '7') }
    segs.push({ b, l: it.l, T, n });
    parts(it.l, it.E, i => who(i, it.l), cs).forEach(e => ev.push({ ...e, b: b + e.b, l: it.l, g: e.g * (whole ? .84 + .16 * f : 1) }));
    backing(it.l, cs, { used, gold, x, cut }).forEach(e => ev.push({ ...e, b: b + e.b }));
    // whoever finished the passage before is still heard, far away
    if (whole && si) { const p = list[si - 1], P = LEVELS[p.l], s = p.E[p.E.length - 1]; for (let t = 0; t < Math.min(T, P.T); t += bar)
      if (!same(at(s, t + 1), at(s, t))) { const c = cs[Math.floor(t / bar)]; put(b + t + bar - 1, 'glock', near(c.pad[rise(P, at(s, t + 1)) % 3], 88), .12) } }
    grow(n, s => L.sec * (s >= n - 3 && (last || !whole) ? 1 + .07 * (s - n + 4) : s === n - 1 ? 1.06 : 1)); b += n;
    if (next) { if (!cut && chordsOf(next.l)[0].tri.includes(tail % 12)) sing([{ b: 0, d: 1, n: tail }], b, 4, .5 + .3 * x, put); return }
    const c = chord(L.end);
    if (!whole) {
      const up = [near(c.root, 48), near(c.tri[2], 55), near(c.root, 60), near(c.tri[1], 64), near(c.tri[2], 67), near(c.root, 72)].sort((p, q) => p - q);
      segs.push({ b, l: it.l, T: 0, n: 6, end: 1 }); put(b, 'bass', near(c.root, 38), .46); roll(b, up, .3); voicings([c])[0].forEach(n => put(b, 'strings', n, .24, { hold: 4 })); sing([{ b: 0, d: 2, n: tail }], b, 4, .8, put); grow(6, .5); b += 6;
      return;
    }
    // The ending. At last the tune is sung to its end, in major, and everyone who ever walked plays one note of it.
    const k = (() => { const r = (c.root + (c.minor ? 3 : 0) - 2 + 24) % 12; return r > 2 ? r - 12 : r })(), key = name => lift(chord(name), k), key2 = t => tune(t).notes.map(m => ({ ...m, n: m.n + k }));
    const four = 'D Gmaj7 Em7 A7 D/F# G A7sus D'.split(' ').map(key), song = 'F#6/ E6/ D6 A5_2 | B5_3 D6 | G6/ F#6/ E6 B5_2 | C#6_3 E6 | A6/ G6/ F#6 D6_2 | B5/ D6/ G6 F#6_2 | E6/ F#6/ G6 E6_2 | D6_4 | D6', held = voicings(four), all = list.flatMap(z => z.E.map((p, i) => ({ k: who(i, z.l), up: rise(LEVELS[z.l], p[p.length - 1]) })));
    segs.push({ b, l: it.l, T: 0, n: 32 + 24, end: 1 });
    sing(key2(song), b, 4, 1, put, q => four[Math.floor((q - b) / 4)]);
    four.forEach((d, j) => { const q = b + j * 4, w = .8 + .2 * Math.min(1, j / 4), lad = ladder(d), low = near(d.bass, 38), rest = j === 7;
      put(q, 'bass', low, .56 * w); if (!rest) put(q + 2, 'bass', near(d.tri[2], low + 4), .36 * w); held[j].forEach(n => put(q, 'strings', n, .36 * w, { hold: 4 })); put(q, 'strings', near(d.root, 43), .3 * w, { hold: 4 });
      (rest ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 3, 2, 1]).forEach((r, i) => put(q + i / 2, 'harp', lad[r], (i ? .19 : .28) * w));
      if (!rest) for (let s = 0; s < 4; s++) { put(q + s + .5, 'marimba', near(d.tri[s % 2 ? 1 : 2], 60), .2 * w); if (s % 2) d.pad.map(pc => near(pc, 65)).sort((u, v) => u - v).slice(-2).forEach((n, z) => put(q + s + z * .04, 'violin', n, .22 * w)) } });
    all.forEach((a, j) => { const s = Math.floor(j * 28 / all.length * 2) / 2, d = four[Math.floor(s / 4)], I = INS[a.k]; put(b + s, a.k, near(d.tri[a.up % 3], I.base + 8 + a.up * .6), .34) });
    grow(32, i => .41 + (i > 26 ? (i - 26) * .02 : 0)); b += 32;
    // then the spring runs down: the five notes once more, slower, and this time they find the way home
    const [g7, a7] = ['Gmaj7', 'A7sus'].map(key), D = near((2 + k + 12) % 12, 74);
    motto(b, D, false, .34); put(b + 4, 'bass', near(g7.bass, 38), .3); voicings([g7])[0].forEach(n => put(b + 4, 'strings', n, .16, { hold: 4 })); roll(b + 4.1, ladder(g7).slice(1, 4), .16);
    [[8, 16], [8.5, 14], [9, 12], [10, 14], [12, 12]].forEach(([s, d], j) => { const g = .32 - .02 * j; put(b + s, 'chime', D + d, g); put(b + s, 'glock', D + d, g * .42); put(b + s, 'harp', D + d, g * .7) });
    voicings([a7])[0].forEach(n => put(b + 8, 'strings', n, .13, { hold: 4 })); put(b + 8, 'bass', near(a7.bass, 38), .24);
    const home = lift(chord('D'), k); voicings([home])[0].forEach(n => put(b + 12, 'strings', n, .17, { hold: 6 })); put(b + 12, 'bass', near(home.root, 38), .32); roll(b + 12, ladder(home), .22, .3); put(b + 16, 'glock', D + 24, .1);
    grow(12, i => .43 * Math.pow(1.05, i)); grow(12, .62); b += 24;
  });
  const clock = [0]; len.forEach((d, i) => clock.push(clock[i] + d));
  const tm = q => { const i = Math.max(0, Math.min(len.length - 1, Math.floor(q))); return clock[i] + (q - i) * len[i] };
  const beat = t => { if (t <= 0) return t / len[0]; let lo = 0, hi = len.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; clock[m] <= t ? lo = m : hi = m } return lo + (t - clock[lo]) / len[lo] };
  // nobody plays exactly on the grid, and a chord is never struck by one hand
  ev.forEach((e, j) => { e.t = Math.max(0, tm(e.b) + (e.tune ? 0 : jitter(e.b, j) * .016)); if (e.hold) e.len = tm(e.b + e.hold) - tm(e.b); e.g *= 1 + jitter(j, e.b) * .12 });
  ev.sort((p, q) => p.t - q.t);
  return { ev, segs, len: b, tm, beat, dur: clock[clock.length - 1] + 2 };
}

/* ---------- what sounds while you walk ---------- */
// Step n: the same notes the arrangement will use the first time through. Each step turns the crank by one beat.
function stepNotes(l, E, who, n) {
  const cs = chordsOf(l), sec = Math.min(.42, LEVELS[l].sec), mine = parts(l, E, who, cs, 1), used = E.map((_, i) => who(i)), gold = !!LEVELS[l].free || golden(LEVELS[l], E.filter(Boolean), n);
  return mine.concat(backing(l, cs, { used, gold, x: .7 }).filter(e => e.k !== 'strings')).filter(e => Math.floor(e.b) === n - 1).map(e => ({ ...e, d: (e.b - n + 1) * sec }));
}
// The chord that is held under step n
const bed = (l, n) => { const cs = chordsOf(l); return voicings(cs)[Math.floor(Math.max(0, n - 1) / barOf(l)) % cs.length] };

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
        BUF[k].push({ n, buf, on: Math.max(0, on / buf.sampleRate - .003), gain: set.gain, loop: set.loop }); count++;
      }).catch(() => {})) } }
    await Promise.all(jobs); done = true; return count > 0;
  })();
}
// A room for the instruments: a few early walls, then a tail that gets darker as it fades.
const ROOM = {};
function room(ctx) {
  const R = ctx.sampleRate; if (ROOM[R]) return ROOM[R]; const n = R * 3.6 | 0, b = ctx.createBuffer(2, n, R);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0, z = 0; for (let i = 0; i < n; i++) { const u = i / n, a = .46 * Math.pow(1 - u, 1.7) + .03; y += a * ((Math.random() * 2 - 1) - y); z += .02 * (y - z);
      d[i] = (y - z) * Math.exp(-5 * u) * Math.min(1, i / (R * .035)) * .9 }
    [[.011, .5], [.019, .38], [.027, .33], [.041, .24], [.058, .17]].forEach(([t, g], j) => { d[((t + (c ? .0023 : 0) * (j % 2 ? 1 : -1)) * R) | 0] += g * (j % 2 ? -1 : 1) }) }
  return ROOM[R] = b;
}
// The last touch for everything together: softer on top, and never too loud
function master(ctx, from) {
  const soft = ctx.createBiquadFilter(), lim = ctx.createDynamicsCompressor(), out = ctx.createGain(); soft.type = 'highshelf'; soft.frequency.value = 4200; soft.gain.value = -3;
  lim.threshold.value = -7; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = .003; lim.release.value = .18; from.connect(soft); soft.connect(lim); lim.connect(out); out.connect(ctx.destination); return out;
}
function rig(ctx, bare) {
  const mix = ctx.createGain(), wet = ctx.createGain(), cut = ctx.createBiquadFilter(), hall = ctx.createConvolver(); mix.gain.value = 1.75; wet.gain.value = .46; cut.type = 'highpass'; cut.frequency.value = 190; hall.buffer = room(ctx);
  wet.connect(cut); cut.connect(hall); hall.connect(mix); if (bare) mix.connect(ctx.destination); const out = bare ? mix : master(ctx, mix);
  // one group of notes that can be faded out together
  const group = () => { const d = ctx.createGain(), w = ctx.createGain(); d.connect(mix); w.connect(wet); return { d, w, seat: {}, stop(s = .25) { for (const z of [d, w]) z.gain.setTargetAtTime(0, ctx.currentTime, s); setTimeout(() => { d.disconnect(); w.disconnect() }, s * 6000 + 200) } } };
  const seat = (B, k, pan = INS[k].pan) => { const id = k + pan; return B.seat[id] || (B.seat[id] = (() => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = pan; p.connect(B.d); p.connect(B.w); return p })()) };
  let turn = 0;
  // a bowed note: it swells, stays as long as it is needed and sinks away
  const bow = (B, n, g, t, hold) => {
    const set = BUF.strings; if (!set || !set.length) return null; const p = set.reduce((a, z) => Math.abs(z.n - n) < Math.abs(a.n - n) ? z : a), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), swell = hold ? Math.min(.9, hold * .4) : 1.6;
    s.buffer = p.buf; s.playbackRate.value = Math.pow(2, (n - p.n) / 12); s.loop = true; s.loopStart = .1; s.loopEnd = .1 + p.loop; f.type = 'lowpass'; f.frequency.value = 2400; f.Q.value = .2;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * INS.strings.gain * p.gain, t + swell); if (hold) { v.gain.setValueAtTime(g * INS.strings.gain * p.gain, t + hold); v.gain.setTargetAtTime(0, t + hold, INS.strings.off) }
    s.connect(f); f.connect(v); v.connect(seat(B, 'strings', n < 57 ? .3 : n < 64 ? 0 : -.3)); s.start(t, .1 + (n * .37) % p.loop); if (hold) s.stop(t + hold + 2.6);
    return { off(at = ctx.currentTime) { v.gain.cancelScheduledValues(at); v.gain.setTargetAtTime(0, at, .7); s.stop(at + 4.5) } };
  };
  const note = (B, e, t) => {
    if (e.k === 'strings') return bow(B, e.n, e.g, t, e.len || 1);
    const I = INS[e.k], set = BUF[e.k]; if (!set || !set.length) return;
    const d = Math.min(...set.map(z => Math.abs(z.n - e.n))), c = set.filter(z => Math.abs(z.n - e.n) < d + .4), pick = c[turn++ % c.length];
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), rate = Math.pow(2, (e.n - pick.n) / 12), ring = Math.min(I.ring, (pick.buf.duration - pick.on) / rate), g = e.g * I.gain * pick.gain;
    s.buffer = pick.buf; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = 2200 + 9000 * Math.min(1, e.g * 1.3); f.Q.value = .3;   // softer notes are also darker
    v.gain.setValueAtTime(g, t); v.gain.setValueAtTime(g, t + ring * .55); v.gain.setTargetAtTime(0, t + ring * .55, I.off);
    s.connect(f); f.connect(v); v.connect(seat(B, e.k)); s.start(t, pick.on); s.stop(t + ring + I.off * 2);
  };
  // the chord that waits with you while you think
  const under = () => { const B = group(), on = {}; return { set(ns, g) { const t = ctx.currentTime + .01; for (const n in on) if (!ns.includes(+n)) { on[n] && on[n].off(t); delete on[n] } ns.forEach(n => { if (!on[n]) { const v = bow(B, n, g, t); if (v) on[n] = v } }) }, stop() { for (const n in on) { on[n].off(); delete on[n] } } } };
  return { ctx, out, group, note, under };
}
// The whole piece as a WAV file. It is played in pieces of eight seconds, a few at a time, each with its own echo, and then put together.
async function wav(song, rate = 44100, level) {
  await load(); const total = Math.ceil(song.dur * rate), all = new OfflineAudioContext(2, total, rate), sum = all.createBuffer(2, total, rate), PART = 8, todo = Array.from({ length: Math.ceil(song.dur / PART) }, (_, i) => i * PART);
  const some = async () => { for (;;) { const from = todo.shift(); if (from === undefined) return; const ev = song.ev.filter(e => e.t >= from && e.t < from + PART); if (!ev.length) continue;
    const end = Math.max(...ev.map(e => e.t + (e.k === 'strings' ? (e.len || 1) + 2.6 : INS[e.k].ring + INS[e.k].off * 2))) + 3.7, o = new OfflineAudioContext(2, Math.min(total - from * rate, Math.ceil((end - from) * rate)), rate), q = rig(o, true), B = q.group(); ev.forEach(e => q.note(B, e, e.t - from + .05));
    const b = await o.startRendering(); for (const c of [0, 1]) { const x = b.getChannelData(c), y = sum.getChannelData(c), z = from * rate; for (let i = 0; i < x.length; i++) y[z + i] += x[i] } } };
  await Promise.all([some(), some(), some()]); const s = all.createBufferSource(); s.buffer = sum; master(all, s); s.start();
  const a = await all.startRendering(), l = a.getChannelData(0), r = a.getChannelData(1), n = a.length, d = new DataView(new ArrayBuffer(44 + n * 4)), w = (p, t) => [...t].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 4, true);
  let top = 1e-6; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); const k = (level || Math.min(2.5, .89 / top)) * 32767;
  for (let i = 0; i < n; i++) { const end = Math.min(1, (n - i) / rate); d.setInt16(44 + i * 4, l[i] * k * end, true); d.setInt16(46 + i * 4, r[i] * k * end, true) }
  return new Blob([d], { type: 'audio/wav' });
}
const order = i => i === STAGE ? 10.5 : i;                // the open stage comes just before the finale
G.MUSIC = { INS, PLAY, chord, near, rise, compose, parts, backing, tune, ladder, voicings, chordsOf, barOf, stepNotes, bed, load, loaded: () => done, rig, wav, order };
})(typeof window === 'undefined' ? globalThis : window);
