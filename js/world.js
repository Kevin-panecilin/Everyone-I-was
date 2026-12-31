// The instrument: what every level looks like, and how its map becomes something that can sound.
// The path is a row of lacquered keys on a bed of gold. Glass pipes hang under them, longer for lower notes, and fill with light
// when their key is struck. Gates are harps, home is the rose of a lute, and every new you is played by a gramophone.
(function (G) {
const { Shape, M, hex, curve, add } = G.SHAPES, R = G.RULES, { tile } = R;

// From the middle of the night to a morning of white and gold.
// paper: the air, top, middle, bottom. top: the lacquer of the keys. body: the glass, above and below. hill: the curtains of light in the sky.
// line: the strings. orb: the cymbal in the sky: colour, place on the screen (x, y), size. night: how much sounds and lanterns light up.
// more: how many groups of tall pipes stand behind.
const SIGN = { a: '#e4573d', b: '#3d78e8', c: '#23a37c', e: '#e8ab3a' };
const LOOK = [
  { paper: ['#070b24', '#121b4a', '#22306e'], top: '#2c4a96', body: ['#4f8dff', '#36d6d0'], hill: ['#3a6cf0', '#1fb5b0'], line: '#ffd9a0', orb: ['#ffd9a0', .17, .74, .1], night: 1, more: 3 },
  { paper: ['#041224', '#0a2c4c', '#14506c'], top: '#1f6088', body: ['#38b4f0', '#7ce8d8'], hill: ['#2b9ae0', '#35d0b0'], line: '#ffe0ac', orb: ['#ffe2b4', .85, .76, .085], night: 1, more: 4 },
  { paper: ['#03150f', '#08342c', '#105446'], top: '#1c6a56', body: ['#3fdca4', '#58c8e8'], hill: ['#28c898', '#3a9ed8'], line: '#ffe2ae', orb: ['#ffe8c0', .15, .77, .08], night: 1, more: 4 },
  { paper: ['#14051c', '#341038', '#5c1f50'], top: '#7c2f6c', body: ['#f070c0', '#8e78ff'], hill: ['#d84ea4', '#7050e0'], line: '#ffd8a0', orb: ['#ffd6a8', .86, .75, .095], night: 1, more: 4 },
  { paper: ['#0c0626', '#22124e', '#3c2580'], top: '#4c3aa4', body: ['#a48cff', '#58b4ff'], hill: ['#8064f4', '#3c8ae8'], line: '#ffdcaa', orb: ['#ffe0b8', .16, .77, .085], night: 1, more: 5 },
  { paper: ['#030407', '#0a0e18', '#18202e'], top: '#2a3346', body: ['#c8dcff', '#6c98d8'], hill: ['#5878ac', '#2c4a74'], line: '#ffe0a4', orb: ['#fff0d0', .85, .77, .105], night: 1.1, more: 4 },
  { paper: ['#030a2c', '#0a1c66', '#16389c'], top: '#2348c0', body: ['#6c9cff', '#4ce0ff'], hill: ['#3c6cff', '#24b4e8'], line: '#ffdca0', orb: ['#ffe0ac', .15, .76, .09], night: 1, more: 5 },
  { paper: ['#17030c', '#3c0a20', '#68183a'], top: '#8c2038', body: ['#ff7c9c', '#ffb488'], hill: ['#f0506c', '#b03c98'], line: '#ffdca4', orb: ['#ffdcac', .86, .77, .085], night: 1, more: 5 },
  { paper: ['#1c0a10', '#5a1e18', '#a04a24'], top: '#8a2f1c', body: ['#ffa050', '#4cd0c4'], hill: ['#ff9048', '#e04860'], line: '#ffe4a8', orb: ['#ffe0a8', .17, .74, .1], night: .92, more: 4 },
  { paper: ['#3a2440', '#93503f', '#e29a55'], top: '#1c5f64', body: ['#ffb45c', '#ffe0a0'], hill: ['#ffc474', '#ff8c5c'], line: '#fff0c8', orb: ['#ffecc0', .84, .72, .11], night: .8, more: 4 },
  { paper: ['#c98a6c', '#ecc08c', '#fbe6b8'], top: '#f8ecd4', body: ['#1c8c9c', '#2c70b8'], hill: ['#fff0c4', '#f4c890'], line: '#c07c28', orb: ['#ffeabc', .17, .7, .12], night: .3, more: 5, ink: '#3d2416', day: 1 },
  { paper: ['#e0b050', '#f3d68c', '#fff3cc'], top: '#fff9ee', body: ['#1f78c4', '#1f9c90'], hill: ['#fffae0', '#ffdca4'], line: '#b87420', orb: ['#ffeec6', .84, .74, .14], night: .22, more: 6, ink: '#3a2014', day: 1 },
  { paper: ['#06060e', '#12122a', '#222850'], top: '#cfc8dc', body: ['#9cb4ff', '#70e0dc'], hill: ['#6474dc', '#38a8b0'], line: '#ffe0ac', orb: ['#ffeccc', .86, .76, .085], night: 1, more: 6 }];
// The road home, for the first and the last picture
const ROAD = { n: '', T: 24, K: 40, road: 1, m: ['S...', '   .', '   ...', '     .', '     ....G'], st: { '1,0': '>', '3,1': 'v', '5,3': 'v', '6,4': '>' },
  ch: G.LEVELS[0].ch, tune: G.LEVELS[0].tune,
  look: { paper: ['#060920', '#121840', '#242e6c'], top: '#2e4494', body: ['#6490ff', '#44d8d4'], hill: ['#4468f0', '#24b0b4'], line: '#ffdca4', orb: ['#ffdeac', .78, .74, .125], night: 1, more: 6 } };

/* ---------- how it is seen ---------- */
// From a little to the right and from above, without a vanishing point, so that a circle stays a circle and every key has the same size.
function view(tall) {
  const a = tall ? .56 : .4, p = tall ? .72 : .64, c = Math.cos(a), s = Math.sin(a), C = Math.cos(p), S = Math.sin(p), r = [c, 0, -s], u = [-s * S, C, -c * S], v = [s * C, S, c * C];
  return { x: [r[0], u[0]], z: [r[2], u[2]], y: C, r, u, v, slope: [v[0] / v[2], v[1] / v[2]], right: r, up: u, yaw: a, tall };
}

/* ---------- how it is built ---------- */
function dice(seed) { let a = seed * 9301 + 49297; return () => (a = (a * 16807 + 11) % 2147483647) / 2147483647 }
const openTo = (l, p, f) => { const x = tile(l, p[0] + 1, p[1]) !== null && tile(l, p[0] - 1, p[1]) !== null, z = tile(l, p[0], p[1] + 1) !== null && tile(l, p[0], p[1] - 1) !== null; return x && !z ? 'x' : z && !x ? 'z' : f };
const INLAY = { plain: 0, start: 1, down: 2, right: 3, home: 4, bare: 5, frame: 6 };

// Things that also stand in scene.js in a smaller size
const PARTS = {
  // a sign: a disc of enamel in a ring of gold, in the plane of p and q
  medal: (s, c, p, q, r, kind) => { const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; s.paint(M.ICON).picture(add(c, n, .012), p, q, r, kind); s.paint(M.GOLD).torus(c, p, q, r + .012, .026, 48, 10).torus(add(c, n, .014), p, q, r - .034, .0065, 48, 6) },
  bell: s => { s.paint(M.GOLD).lathe(0, 0, 0, [[0, .012], [.03, .01], [.052, -.004], [.066, -.03], [.074, -.075], [.084, -.13], [.1, -.185], [.124, -.23], [.152, -.262], [.158, -.274], [.15, -.284], [.13, -.276], [.1, -.22], [0, -.12]], 40); s.lathe(0, 0, 0, [[0, .075], [.018, .068], [.026, .05], [.018, .03], [.03, .012]], 16); s.torus([0, -.07, 0], [1, 0, 0], [0, 0, 1], .0765, .006, 40, 6).torus([0, -.215, 0], [1, 0, 0], [0, 0, 1], .118, .007, 40, 6).ball(0, -.29, 0, .032, 16) }
};

function build(L, Ht, look, cam) {
  const s = new Shape(), air = new Shape(), rnd = dice(G.LEVELS.indexOf(L) + 5), st = L.st || {}, start = R.start(L), cells = []; L.m.forEach((r, z) => [...r].forEach((c, x) => c !== ' ' && cells.push([x, z, c])));
  const empty = (x, z) => tile(L, x, z) === null, gates = {}, top = {}, mouths = {}; for (const k in Ht) top[k] = Ht[k] - (st[k] ? .92 : 0);
  const [vx, vy] = cam.slope, front = Math.atan2(1, vx), flatRight = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)], UP = [0, 1, 0];
  // Would something this tall on cell c hide a tile of the path?
  const hides = (c, h, wide = .5) => Object.keys(Ht).some(k => { const [x, z] = k.split(',').map(Number); for (let t = .1; t < 8; t += .1) if (Math.abs(x + vx * t - c[0]) < wide + .2 && Math.abs(z + t - c[1]) < .5 && Ht[k] + vy * t < h) return true; return false });
  const when = (x, z) => { s.wait = air.wait = Math.min(1.2, Math.hypot(x - start[0], z - start[1]) * .1) };
  const rises = cells.map(c => G.MUSIC.rise(L, c)), lo = Math.min(...rises), hi = Math.max(...rises), deep = (x, z) => .62 + 1.15 * (1 - (G.MUSIC.rise(L, [x, z]) - lo) / Math.max(1, hi - lo));

  // One glass pipe from y down, round at its end, with a gold collar. Only the half you can see is made. axis: the direction in which its neighbours stand
  function pipe(x, z, y, r, long, axis = [1, 0], { cap = false, collar = .05 } = {}) {
    const a0 = front - 1.85, a1 = front + 1.85, line = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; line.push([Math.sin(a) * r, -long + r - Math.cos(a) * r]) } line.push([r, -long * .5]); if (cap) for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; line.push([Math.cos(a) * r, -r + Math.sin(a) * r]) } else line.push([r, 0]);
    s.paint(M.GLASS, [axis[0], axis[1], rnd()]).lathe(x, y, z, line, 14, a0, a1, h => Math.min(1, -h / long));
    const k = r * .14, c = -collar; s.paint(M.GOLD).lathe(x, y, z, [[r, c - r * .5], [r + k, c - r * .44], [r + k * 1.5, c - r * .22], [r + k, c], [r, c + r * .06]], 14, a0, a1).lathe(x, y, z, [[0, -long - r * .42], [r * .13, -long - r * .34], [r * .17, -long - r * .2], [r * .1, -long - r * .06], [r * .3, -long + r * .05]], 8, a0, a1);
    if (cap) s.lathe(x, y, z, [[r * .3, -r * .04], [r * .1, r * .06], [r * .17, r * .2], [r * .13, r * .34], [0, r * .42]], 8, a0, a1);
  }
  // The pipes under a key, in one falling line around the two sides you can see
  function under(x, z, y, long) {
    const f = empty(x, z + 1) || (Ht[[x, z + 1]] ?? -9) < y - .5, e = empty(x + 1, z) || (Ht[[x + 1, z]] ?? -9) < y - .5;
    [[-.36, .36], [-.12, .36], [.12, .36], [.36, .36], [.36, .12], [.36, -.12], [.36, -.36]].forEach(([a, b], i) => { if (i < 3 ? f : i > 3 ? e : f || e) pipe(x + a, z + b, y, .1185, long * (1 - .085 * i + .03 * Math.sin(i * 1.9 + x)), i < 3 ? [1, 0] : i > 3 ? [0, 1] : [0, 0]) }); mouths[[x, z]] = [x + .05, y - long, z + .4];
  }
  // A key: lacquer with an inlay, on its bed of gold
  function key(x, y, z, inlay = 0, hue = [1, 1, 1]) { s.paint(M.LACQUER, hue).slab(x - .474, y - .115, z - .474, x + .474, y, z + .474, { top: M.KEY, inlay }); s.paint(M.GOLD).slab(x - .5, y - .16, z - .5, x + .5, y - .125, z + .5, { r: .05, bevel: .012, steps: 3 }) }
  // Something that stands on a key and is mirrored in it
  const on = (y, f) => { s.floor = y; f(); s.floor = -99 };

  let doorway = null; const G0 = cells.find(c => c[2] === 'G'); if (G0) { const [x, z] = G0, cell = empty(x, z - 1) ? [x, z - 1] : [x - 1, z]; doorway = { tile: [x, z], y: Ht[[x, z]], cell, turn: cell[0] === x ? 0 : Math.PI / 2 }; top[cell] = doorway.y }

  /* ---------- the path ---------- */
  for (const [x, z, c] of cells) {
    when(x, z); const y = Ht[[x, z]], stair = st[[x, z]], hue = L.free ? (d => [0, 1, 2].map(i => .62 + .38 * Math.cos(d * .42 + i * 2.1 + .6)))(G.MUSIC.rise(L, [x, z])) : [1, 1, 1];
    if (stair) { // five narrow keys, each a little lower
      const d = R.FALL[stair], n = 5; for (let i = 0; i < n; i++) { const a = -.5 + i / n + .008, b = -.5 + (i + 1) / n - .008, h = y - (i + .5) / n, m = (a + b) / 2, o = { r: .035, bevel: .02, top: M.KEY, inlay: INLAY.bare, steps: 3 };
        s.paint(M.LACQUER); d[0] ? s.slab(x + a, h - .075, z - .474, x + b, h, z + .474, o) : s.slab(x - .474, h - .075, z + a, x + .474, h, z + b, o); s.paint(M.GOLD); d[0] ? s.slab(x + a - .006, h - .096, z - .49, x + b + .006, h - .078, z + .49, { r: .03, bevel: .007, steps: 2 }) : s.slab(x - .49, h - .096, z + a - .006, x + .49, h - .078, z + b + .006, { r: .03, bevel: .007, steps: 2 });
        if (d[0]) for (const q of [.38, .12]) pipe(x + m, z + q, h - .105, .068, .95 - i * .1, [0, 0], { collar: .03 }); else { pipe(x + .39, z + m, h - .105, .068, .95 - i * .1, [0, 0], { collar: .03 }); if (i === n - 1) for (const q of [-.39, -.13, .13]) pipe(x + q, z + m, h - .105, .068, .5, [0, 0], { collar: .03 }) } }
      mouths[[x, z]] = [x, y - 1.4, z + .3]; continue }
    if (c === '~') { // the stream runs a little lower, between two rails, and falls over the edge like strings
      const along = openTo(L, [x, z], 'x') === 'x'; s.place(x, 0, z, along ? 0 : Math.PI / 2, () => { s.paint(M.LACQUER, [.6, .6, .7]).slab(-.5, y - .5, -.5, .5, y - .42, .5, { r: .02, steps: 1 }); s.paint(M.GOLD).slab(-.5, y - .54, -.5, .5, y - .505, .5, { r: .02, bevel: .01, steps: 1 }); s.paint(M.WATER).quad([-.5, y - .2, -.5], [-.5, y - .2, .5], [.5, y - .2, .5], [.5, y - .2, -.5], UP); s.paint(M.GOLD); for (const q of [-.5, .5]) { s.sweep([[-.5, y - .12, q], [.5, y - .12, q]], () => .018, 10); for (const e of [-.44, 0, .44]) s.lathe(e, y, q, [[.014, -.5], [.014, -.13], [.026, -.12], [0, -.085]], 10) } });
      air.place(x, 0, z, along ? 0 : Math.PI / 2, () => { const n = 14; air.paint(M.FALL); for (let i = 0; i < n; i++) { const P = t => [y - .2 - t * t * 2.5, .5 + Math.min(1, t * 3) * .07], [h0, z0] = P(i / n), [h1, z1] = P((i + 1) / n), q = (u, h, w, t) => air.dot([u, h, w], [0, .2, 1], t, [u + .5, 0, 0]); q(-.49, h0, z0, i / n); q(.49, h0, z0, i / n); q(.49, h1, z1, (i + 1) / n); q(-.49, h0, z0, i / n); q(.49, h1, z1, (i + 1) / n); q(-.49, h1, z1, (i + 1) / n) } }); continue }
    key(x, y, z, c === 'v' ? INLAY.down : c === '>' ? INLAY.right : c === 'S' ? INLAY.start : c === 'G' ? INLAY.home : 'abcn*'.includes(c) || R.isGate(c) ? INLAY.frame : INLAY.plain, hue); under(x, z, y - .16, deep(x, z));
    if (R.isGate(c)) harp(x, y, z, c); if (c === '*') frame(x, y, z);
  }
  // A gate is a harp: two pillars, a neck with a bend in it, and seven strings, which game and scene stretch and part
  function harp(x, y, z, c) {
    const ks = c === 'D' ? ['a', 'b'] : [c.toLowerCase()], axis = openTo(L, [x, z], 'x'), turn = axis === 'x' ? Math.PI / 2 : 0, neck = q => 1.16 + .075 * Math.sin((q + .44) / .88 * Math.PI * 2 + .3) + q * .13; gates[[x, z]] = { x, z, y, c, ks, turn, open: 0, wait: s.wait, neck };
    on(y, () => { s.place(x, y, z, turn, () => { s.paint(M.GOLD).sweep([...Array(33)].map((_, i) => { const q = -.45 + .9 * i / 32; return [q, neck(q), 0] }), t => .026 + .017 * Math.sin(t * Math.PI) ** 2 + .008 * t, 14, { flat: .8 });
        for (const q of [-.44, .44]) { const h = neck(q); s.lathe(q, 0, 0, [[.082, 0], [.084, .012], [.076, .026], [.052, .034], [.044, .05], [.05, .064], [.036, .078], [.026, .11], [.0235, h * .5], [.022, h - .1], [.034, h - .085], [.036, h - .07], [.026, h - .055], [.04, h - .02], [.046, h + .012], [.036, h + .044], [.016, h + .058], [.018, h + .075], [.012, h + .092], [0, h + .1]], 20) } });
      ks.forEach((k, i) => { const w = ks.length > 1 ? (i - .5) * .5 : 0, c = [x + cam.r[0] * w, y + 1.64, z + cam.r[2] * w]; PARTS.medal(s, c, cam.r, cam.u, .19, 'abce'.indexOf(k) + 1); s.sweep(curve([[x, y + neck(0), z], [x + (c[0] - x) * .7, y + neck(0) + .1, z + (c[2] - z) * .7], [c[0] - cam.u[0] * .2, c[1] - cam.u[1] * .2, c[2] - cam.u[2] * .2]], 6), () => .012, 8) }) });
  }
  // a bell hangs from a beam whose ends turn up, at the back of its key
  function frame(x, y, z) { on(y, () => s.place(x, y, z - .3, 0, () => { s.paint(M.GOLD); for (const q of [-.4, .4]) s.lathe(q, 0, 0, [[.07, 0], [.072, .012], [.06, .028], [.036, .036], [.024, .06], [.02, .6], [.02, 1.24], [.032, 1.255], [.026, 1.28], [.02, 1.3]], 18); s.sweep([...Array(29)].map((_, i) => { const t = i / 14 - 1; return [t * .58, 1.3 + .13 * t ** 4, 0] }), t => .03 - .016 * Math.abs(t * 2 - 1) ** 2, 12).ball(-.58, 1.43, 0, .024, 14).ball(.58, 1.43, 0, .024, 14) })) }

  /* ---------- home: the rose of a lute, with light behind it ---------- */
  if (doorway) {
    const [x, z] = doorway.cell, y = doorway.y, k = hides([x, z], y + 1.5) ? .84 : 1, r = .5 * k, c = [x, y + r + .13, z]; when(x, z); doorway.mid = c; doorway.r = r; key(x, y, z, INLAY.frame); under(x, z, y - .16, 1.7);
    on(y, () => { s.paint(M.GOLD).torus(c, flatRight, UP, r, .05 * k, 72, 16).torus(c, flatRight, UP, r - .068 * k, .014 * k, 72, 8).torus(c, flatRight, UP, r + .115 * k, .009 * k, 72, 8); for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2, q = add(add(c, flatRight, Math.cos(a) * (r + .115 * k)), UP, Math.sin(a) * (r + .115 * k)); if (Math.sin(a) > -.93) s.ball(...q, (i % 2 ? .02 : .03) * k, 12) }
      s.lathe(x, y, z, [[.2, 0], [.204, .014], [.19, .03], [.12, .04], [.07, .06], [.055, .09], [.07, .13]], 32); s.paint(M.ROSE).picture(c, flatRight, UP, r - .05 * k, 0, 48) });
  }

  /* ---------- the gramophone: it plays every you there has been ---------- */
  const sy = Ht[start], used = new Set(Object.keys(top)), gate = !L.free && [[start[0], start[1] - 1, 0], [start[0] - 1, start[1], Math.PI / 2]].find(q => !used.has(q[0] + ',' + q[1]) && !hides(q, sy + 1.7)); let porch = null;
  if (gate) { const [x, z, turn] = gate; porch = gate; when(x, z); used.add(x + ',' + z); top[[x, z]] = sy; key(x, sy, z, INLAY.frame); under(x, z, sy - .16, 1.35);
    on(sy, () => s.place(x, sy, z, turn ? turn - .5 : .16, () => {
      s.paint(M.LACQUER, [.75, .75, .8]).slab(-.33, .035, -.33, .33, .2, .33, { r: .05, bevel: .02 }); s.paint(M.GOLD).slab(-.36, 0, -.36, .36, .035, .36, { r: .06, bevel: .014 }).slab(-.345, .2, -.345, .345, .222, .345, { r: .055, bevel: .01 }); s.paint(M.HAIR).lathe(0, .222, .04, [[.27, 0], [.275, .008], [.27, .016], [0, .016]], 44); s.paint(M.GOLD).lathe(0, .24, .04, [[.08, 0], [.08, .004], [.012, .005], [.01, .03], [0, .034]], 24);
      const d = [0, .33, .944], side = [1, 0, 0], u = [0, .944, -.33], throat = [0, .86, -.2]; s.sweep(curve([[0, .2, -.28], [0, .4, -.36], [0, .62, -.4], [0, .78, -.34], throat, add(throat, d, .05)], 7), t => .03 + .012 * t, 14).ball(0, .24, -.28, .05, 18);
      // the bell opens like a flower
      const bell = (a, t) => { const w = .04 + .42 * Math.pow(t, 2.5), e = w * (1 + .07 * t ** 4 * Math.cos(a * 9)), l = .58 * (1 - (1 - t) ** 1.35) - .05 * t ** 8 + .022 * t ** 6 * Math.cos(a * 9), c = add(throat, d, l); return add(add(c, side, Math.cos(a) * e), u, Math.sin(a) * e) };
      s.skin((q, t) => bell(q * Math.PI * 2, t), 108, 26, true, (q, t) => .3 + .7 * t); s.sweep([...Array(109)].map((_, i) => bell(i / 108 * Math.PI * 2, 1)), () => .0105, 8, { closed: true });
    })) }

  /* ---------- tall pipes behind, wherever they do not stand in the way ---------- */
  const near = []; for (let x = -2; x <= 11; x++) for (let z = -2; z <= 9; z++) if (!used.has(x + ',' + z)) { let y = -9; for (const [k, h] of Object.entries(Ht)) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - x) + Math.abs(b - z) === 1) y = Math.max(y, h) } if (y > -9) near.push([x, z, y, rnd() + z * .25]) } near.sort((a, b) => a[3] - b[3]);
  const keep = Object.values(gates).flatMap(g => [[g.x, g.y + .7, g.z, .6], [g.x, g.y + 1.64, g.z, .42]]); if (doorway) keep.push([...doorway.mid, .8]); if (porch) keep.push([porch[0], sy + .9, porch[1], .7]); for (const [x, z, c] of cells) if (c === '*') keep.push([x, Ht[[x, z]] + .8, z - .3, .7]); else keep.push([x, Ht[[x, z]] + .4, z, .35]);
  const row = (x, y, z) => x * cam.r[0] + y * cam.r[1] + z * cam.r[2], col = (x, y, z) => x * cam.u[0] + y * cam.u[1] + z * cam.u[2], away = (x, y, z) => x * cam.v[0] + y * cam.v[1] + z * cam.v[2], clear = (x, z, y, h) => !keep.some(([a, b, c, r]) => away(x, y, z) > away(a, b, c) - .3 && Math.abs(row(x, y, z) - row(a, b, c)) < r + .4 && col(x, y - 1, z) < col(a, b, c) + r && col(x, y + h, z) > col(a, b, c) - r);
  const stand = []; for (const [x, z, y] of near) { if (stand.length >= (look.more || 0)) break; if (doorway && Math.abs(x - doorway.cell[0]) + Math.abs(z - doorway.cell[1]) < 2) continue; const X = row(x, y, z), Y = col(x, y, z); if (X - .4 < cam.x0 || X + .4 > cam.x1) continue; const h = [2.1, 1.7, 1.35, 1, .7].find(q => Y + q * cam.y < cam.y1 + .1 && !hides([x, z], y + q, .62) && clear(x, z, y, q)); if (!h || (h < 1 && rnd() < .5)) continue; stand.push([x, z]); when(x, z); top[[x, z]] = y + h * .5;
    const n = 6, form = rnd() * 3 | 0; for (let i = 0; i < n; i++) { const t = i / (n - 1), q = h * (.5 + .5 * [Math.sin(t * Math.PI), t * t * (3 - 2 * t), 1 - t * t * (3 - 2 * t)][form]); pipe(x - .4 + .8 * t, z, y + q, .079, q + .7 + .8 * Math.sin(t * Math.PI), [1, 0], { cap: true, collar: .14 }) }
    s.paint(M.GOLD); for (const e of [.1, .155]) s.sweep([[x - .5, y + e, z + .085], [x + .5, y + e, z + .085]], () => .0125, 8); for (const q of [-.5, .5]) s.ball(x + q, y + .1275, z + .085, .038, 14) }

  const high = new Float32Array(24 * 24).fill(-99); for (const k in top) { const [x, z] = k.split(',').map(Number); if (x > -7 && z > -7 && x < 18 && z < 18) high[(z + 6) * 24 + x + 6] = top[k] }
  return { shape: s, air, doorway, porch, gates, mouths, high, floor: Math.min(...Object.values(Ht)) };
}
G.WORLD = { LOOK, ROAD, SIGN, PARTS, view, build };
})(window);
