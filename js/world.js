// The instrument: what every level looks like, and how its map becomes something that can sound.
// The path is a row of keys. Pipes hang under them, longer for lower notes. Gates are harps, home is a sound hole,
// and every new you comes out of a horn. All of it is painted with a few pigments and one gold brush.
(function (G) {
const { Shape, M, hex } = G.SHAPES, R = G.RULES, { tile } = R;

// The night turns to morning by the paper it is painted on: indigo at first, bare gold at the end.
// paper: top, middle, bottom. top: the keys. body: the pipes, above and below. hill: the mountains, at the ridge and at the foot.
// line: the brush. orb: colour, place on the screen (x, y), size. night: how much the light of sounds and lanterns matters. more: how many groups of tall pipes stand behind.
const SIGN = { a: '#f0603f', b: '#3f7cf0', c: '#2fae74', e: '#f0b93a' };
const LOOK = [
  { paper: ['#0b1238', '#1b2660', '#33407c'], top: '#6d93d8', body: ['#3a5fb4', '#1c5f74'], hill: ['#2f5cae', '#1b6a70'], line: '#f6cd78', orb: ['#ffd993', .2, .74, .07], night: 1, more: 3 },
  { paper: ['#061a36', '#0f3c66', '#1f6488'], top: '#79b9dd', body: ['#2f7db4', '#1a5f73'], hill: ['#2a7fb8', '#1a7a74'], line: '#f6d48a', orb: ['#ffe2a6', .83, .76, .055], night: 1, more: 4 },
  { paper: ['#04211f', '#0a4240', '#1a6a5c'], top: '#86cfae', body: ['#2f9a80', '#155a62'], hill: ['#2c9c80', '#17607a'], line: '#f4d083', orb: ['#ffe8b4', .17, .78, .05], night: 1, more: 4 },
  { paper: ['#1a0826', '#3c1244', '#692856'], top: '#d79abf', body: ['#94407e', '#43307a'], hill: ['#8c3a78', '#3d2f72'], line: '#f8cf7c', orb: ['#ffd9a0', .85, .74, .065], night: 1, more: 4 },
  { paper: ['#120a34', '#2b1a62', '#4d3590'], top: '#b09ee8', body: ['#6c54c0', '#2b5296'], hill: ['#6650bc', '#2a4f92'], line: '#f7d187', orb: ['#ffe4b2', .18, .78, .055], night: 1, more: 5 },
  { paper: ['#04060e', '#0c1424', '#1b2a40'], top: '#93aac4', body: ['#45658a', '#1f3850'], hill: ['#36567c', '#1d3a4e'], line: '#ffd98a', orb: ['#ffedc4', .84, .78, .075], night: 1.1, more: 4 },
  { paper: ['#050a36', '#101f76', '#2340ac'], top: '#86a6f4', body: ['#3a5cd6', '#1a4a92'], hill: ['#3a5fe0', '#1a5c9a'], line: '#f8d27e', orb: ['#ffe0a0', .17, .76, .06], night: 1, more: 5 },
  { paper: ['#26060f', '#5a1024', '#8e2438'], top: '#eba596', body: ['#ba4050', '#5e224c'], hill: ['#a8344a', '#4e2456'], line: '#fcd58c', orb: ['#ffdf9c', .84, .78, .055], night: .95, more: 5 },
  { paper: ['#360c0a', '#84240f', '#c04c26'], top: '#f8bf92', body: ['#d4603a', '#74304a'], hill: ['#2f7f86', '#a83c2a'], line: '#ffe09a', orb: ['#ffe6a8', .19, .68, .07], night: .8, more: 4 },
  { paper: ['#54230f', '#a85a1e', '#e39a42'], top: '#ffe3ab', body: ['#2f8d88', '#8a4a26'], hill: ['#2b8f8a', '#b8682c'], line: '#fff0bf', orb: ['#fff2c4', .82, .62, .08], night: .6, more: 4 },
  { paper: ['#c98f3a', '#e6b95c', '#f4d88e'], top: '#fff3d4', body: ['#2f93a0', '#2a6e9c'], hill: ['#35a092', '#2f78ac'], line: '#8f3a1a', orb: ['#fff9e0', .2, .6, .09], night: .3, more: 5, ink: '#4a1f16', glass: '#5a2a1c', day: 1 },
  { paper: ['#ecc05a', '#f7da88', '#fff0bd'], top: '#fffaea', body: ['#1f86bc', '#1c9a86'], hill: ['#2f95c8', '#3cab92'], line: '#a5361a', orb: ['#fffdf0', .8, .66, .11], night: .22, more: 6, ink: '#4a1c18', glass: '#6a2f1c', day: 1 },
  { paper: ['#080816', '#17173a', '#28305e'], top: '#e4e0f0', body: ['#4a5a9c', '#225a72'], hill: ['#44549c', '#1f6a78'], line: '#f8d488', orb: ['#ffe9ba', .84, .72, .055], night: 1, more: 6 }];
// The road home, for the first and the last picture
const ROAD = { n: '', T: 24, K: 40, road: 1, m: ['S...', '   .', '   ...', '     .', '     ....G'], st: { '1,0': '>', '3,1': 'v', '5,3': 'v', '6,4': '>' },
  ch: G.LEVELS[0].ch, tune: G.LEVELS[0].tune,
  look: { paper: ['#090d30', '#1a2160', '#343c80'], top: '#7e9ae0', body: ['#3f5cba', '#1c6278'], hill: ['#3560b8', '#1a7076'], line: '#f8d080', orb: ['#ffdf9c', .76, .72, .085], night: 1, more: 6 } };

/* ---------- how it is seen ---------- */
// Old scroll paintings show buildings without a vanishing point. On a wide screen the keys lie level, like on a hand scroll;
// on a tall one they come down across it, like on a hanging scroll. x, z and y say where one step goes on the screen.
function view(tall) {
  const [x, z, y] = tall ? [[.86, -.34], [-.36, -.74], .86] : [[1, 0], [-.42, -.66], .74], r = [x[0], 0, z[0]], u = [x[1], y, z[1]], vx = -z[0] / x[0], vy = -(z[1] + vx * x[1]) / y, l = Math.hypot(vx, vy, 1);
  return { x, z, y, r, u, v: [vx / l, vy / l, 1 / l], slope: [vx, vy], right: [1 / x[0], -x[1] / x[0] / y, 0], up: [0, 1 / y, 0], tall };
}

/* ---------- how it is built ---------- */
function dice(seed) { let a = seed * 9301 + 49297; return () => (a = (a * 16807 + 11) % 2147483647) / 2147483647 }
const openTo = (l, p, f) => { const x = tile(l, p[0] + 1, p[1]) !== null && tile(l, p[0] - 1, p[1]) !== null, z = tile(l, p[0], p[1] + 1) !== null && tile(l, p[0], p[1] - 1) !== null; return x && !z ? 'x' : z && !x ? 'z' : f };

function build(L, Ht, look, cam) {
  const s = new Shape(), air = new Shape(), rnd = dice(G.LEVELS.indexOf(L) + 5), st = L.st || {}, start = R.start(L), cells = []; L.m.forEach((r, z) => [...r].forEach((c, x) => c !== ' ' && cells.push([x, z, c])));
  const empty = (x, z) => tile(L, x, z) === null, gates = {}, top = {}, mouths = {}; for (const k in Ht) top[k] = Ht[k] - (st[k] ? .92 : 0);
  const [vx, vy] = cam.slope, front = Math.atan2(1, vx), face = (x, y, z, r = 1) => (u, w) => [x + (cam.right[0] * u) * r, y + (cam.right[1] * u + cam.up[1] * w) * r, z];      // face: a plane that looks straight at you
  // Would something this tall on cell c hide a tile of the path?
  const hides = (c, h, wide = .5) => Object.keys(Ht).some(k => { const [x, z] = k.split(',').map(Number); for (let t = .1; t < 8; t += .1) if (Math.abs(x + vx * t - c[0]) < wide + .2 && Math.abs(z + t - c[1]) < .5 && Ht[k] + vy * t < h) return true; return false });
  const when = (x, z) => { s.wait = air.wait = Math.min(1.3, Math.hypot(x - start[0], z - start[1]) * .11) };
  const rises = cells.map(c => G.MUSIC.rise(L, c)), lo = Math.min(...rises), hi = Math.max(...rises), deep = (x, z) => .8 + 1.5 * (1 - (G.MUSIC.rise(L, [x, z]) - lo) / Math.max(1, hi - lo));

  // One pipe, hanging from y down: its two outlines, its lips, and a mouth that lights up when the key is struck
  function pipe(x, z, y, r, long, mouth, b = 1) {
    const a0 = front - Math.PI / 2, a1 = front + Math.PI / 2, P = (a, h, q = r) => [x + Math.cos(a) * q, h, z + Math.sin(a) * q], arc = (h, w, k) => s.line([...Array(9)].map((_, i) => P(a0 + (a1 - a0) * i / 8, h, r + .004)), w, k);
    s.paint([1, 1, 1], M.BODY).lathe(x, y - long, z, [[r, 0], [r, long]], 14); s.line([P(a0, y), P(a0, y - long)], .8, .75 * b).line([P(a1, y), P(a1, y - long)], .8, .75 * b); arc(y - long, 1, b); arc(y - long + .07, .6, .55 * b);
    if (mouth) { const w = r * .52, m = y - mouth, A = q => front + q / r, o = r + .008, up = [...Array(9)].map((_, i) => { const t = Math.PI * i / 8; return [Math.cos(t) * w, m + Math.sin(t) * w * 1.5] }), base = m - .045, n = [Math.cos(front), 0, Math.sin(front)];
      s.paint([1, 1, 1], M.MOUTH); for (let i = 0; i < 8; i++) s.tri(P(A(0), m, o), P(A(up[i][0]), up[i][1], o), P(A(up[i + 1][0]), up[i + 1][1], o), n); s.line([[w, base], ...up, [-w, base], [w, base]].map(([q, h]) => P(A(q), h, o + .006)), .7, .9 * b) }
  }
  // four pipes under a key. Those you cannot see for others in front are left out.
  function under(x, z, y, long) { const f = empty(x, z + 1) || (Ht[[x, z + 1]] ?? -9) < y - .5, e = empty(x + 1, z) || (Ht[[x + 1, z]] ?? -9) < y - .5; [[-.3, .3, 1], [0, .3, .93], [.3, .3, .86], [.3, 0, .8], [.3, -.3, .76], [-.3, -.3, .7], [0, -.3, .7]].forEach(([a, b, k], i) => { if (i < 3 ? f || e : i < 5 ? e : f && i > 4) pipe(x + a, z + b, y, .143, long * k, (i < 3 && f) || (i > 1 && i < 5 && e) ? .3 : 0) }); mouths[[x, z]] = [x, y - long, z + .23] }
  const cord = (x, z, y) => { for (const [a, b] of [[1, 0], [0, 1]]) if (Ht[[x + a, z + b]] !== undefined && top[[x + a, z + b]] !== undefined && Math.abs(Ht[[x + a, z + b]] - y) < .1 && !st[[x + a, z + b]] && !st[[x, z]]) for (const o of [-.27, .27]) s.line(a ? [[x + .38, y + .012, z + o], [x + .62, y + .012, z + o]] : [[x + o, y + .012, z + .38], [x + o, y + .012, z + .62]], .9, .8) };

  let doorway = null; const G0 = cells.find(c => c[2] === 'G'); if (G0) { const [x, z] = G0, cell = empty(x, z - 1) ? [x, z - 1] : [x - 1, z]; doorway = { tile: [x, z], y: Ht[[x, z]], cell, turn: cell[0] === x ? 0 : Math.PI / 2 }; top[cell] = doorway.y }

  /* ---------- the path ---------- */
  for (const [x, z, c] of cells) {
    when(x, z); const y = Ht[[x, z]], stair = st[[x, z]], hue = L.free ? (d => [0, 1, 2].map(i => .7 + .3 * Math.cos(d * .4 + i * 2.1 + .6)))(G.MUSIC.rise(L, [x, z])) : [1, 1, 1];
    if (stair) { // five narrow keys, each a little lower, with small pipes of their own
      const d = R.FALL[stair], n = 5; for (let i = 0; i < n; i++) { const a = -.5 + i / n + .012, b = -.5 + (i + 1) / n - .012, h = y - (i + .5) / n; s.paint([1, 1, 1]); d[0] ? s.bar(x + a, h - .1, z - .46, x + b, h, z + .46, M.TOP, .8, .8) : s.bar(x - .46, h - .1, z + a, x + .46, h, z + b, M.TOP, .8, .8);
        for (const o of [-.27, 0, .27]) d[0] ? pipe(x + (a + b) / 2, z + o, h - .1, .075, .5 + i * .16, 0, .8) : pipe(x + o, z + (a + b) / 2, h - .1, .075, .5 + i * .1, 0, .8) }
      mouths[[x, z]] = [x, y - 1.6, z + .3]; continue }
    if (c === '~') { // the stream: five lines that flow, and fall over the edge like strings
      const along = openTo(L, [x, z], 'x') === 'x'; s.place(x, 0, z, along ? 0 : Math.PI / 2, () => { s.paint([.55, .55, .6], M.BODY).box(-.5, y - .4, -.5, .5, y - .3, .48); s.paint([1, 1, 1], M.WATER).quad([-.5, y - .22, -.5], [-.5, y - .22, .5], [.5, y - .22, .5], [.5, y - .22, -.5], [0, 1, 0]); s.line([[-.5, y - .22, -.5], [.5, y - .22, -.5]], .7, .5) });
      air.place(x, 0, z, along ? 0 : Math.PI / 2, () => { air.paint([1, 1, 1], M.WATER).quad([-.46, y - 3.1, .5], [.46, y - 3.1, .5], [.46, y - .22, .5], [-.46, y - .22, .5], [0, 0, 1]) }); continue }
    s.paint(hue); s.bar(x - .46, y - .13, z - .46, x + .46, y, z + .46, M.TOP, 1.15, 1); s.line([[x - .38, y + .003, z - .38], [x + .38, y + .003, z - .38], [x + .38, y + .003, z + .38], [x - .38, y + .003, z + .38], [x - .38, y + .003, z - .38]], .55, .45); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.ring((u, w) => [x + a * .27 + u, y + .004, z + b * .27 + w], .032, .7, .7, 10);
    under(x, z, y - .13, deep(x, z)); cord(x, z, y);
    if (c === 'v' || c === '>') for (const o of [-.17, 0, .17]) s.line((c === 'v' ? [[-.2, o - .09], [0, o + .09], [.2, o - .09]] : [[o - .09, -.2], [o + .09, 0], [o - .09, .2]]).map(([a, b]) => [x + a, y + .008, z + b]), 1.5, .8 + o * 2);
    if (c === 'S') { const spiral = [...Array(64)].map((_, i) => { const a = i / 63 * Math.PI * 5, r = .04 + .24 * i / 63; return [x + Math.cos(a) * r, y + .008, z + Math.sin(a) * r] }); s.line(spiral, 1, .8) }
    if (R.isGate(c)) harp(x, y, z, c); if (c === '*') frame(x, y, z);
  }
  // A gate is a harp: a pillar, a bent neck and seven strings, which game and scene stretch and part
  function harp(x, y, z, c) {
    const ks = c === 'D' ? ['a', 'b'] : [c.toLowerCase()], axis = openTo(L, [x, z], 'x'), turn = axis === 'x' ? Math.PI / 2 : 0, neck = q => 1.2 + .1 * Math.sin((q + .46) / .92 * Math.PI * 1.6 + .5) + q * .16; gates[[x, z]] = { x, z, y, c, ks, turn, open: 0, wait: s.wait, neck };
    s.place(x, y, z, turn, () => { const pts = [...Array(15)].map((_, i) => { const q = -.46 + .92 * i / 14; return [q, neck(q), 0] }); s.paint([1, 1, 1], M.GOLD).sweep(pts, t => .032 + .014 * Math.sin(t * Math.PI), 8).sweep([[-.46, 0, 0], [-.47, .4, 0], [-.47, .9, 0], [-.46, neck(-.46), 0]], t => .05 - .016 * t, 8).sweep([[.46, 0, 0], [.47, .3, 0], [.47, .9, 0], [.46, neck(.46), 0]], t => .05 - .016 * t, 8);
      for (const q of [-.46, .46]) s.lathe(q, 0, 0, [[.075, 0], [.075, .05], [.05, .08]], 12); s.lathe(-.46, neck(-.46), 0, [[.02, 0], [.05, .03], [.05, .07], [0, .11]], 10).lathe(.46, neck(.46), 0, [[.02, 0], [.05, .03], [.05, .07], [0, .11]], 10) });
    ks.forEach((k, i) => { const u = ks.length > 1 ? (i - .5) * .5 : 0, a = face(x, y + 1.74, z + .02), at = (p, q) => a(p + u, q); s.paint(SIGN[k], M.PAINT).disc((p, q) => at(p * .235, q * .235), cam.v); s.ring(at, .235, 1.3, 1.2).ring(at, .2, .6, .7); if (!i) s.line([[x, y + neck(0), z], a(0, -.235)], 1, .8) });
  }
  // a bell hangs from a beam whose ends turn up, at the back of its key
  function frame(x, y, z) { s.place(x, y, z - .3, 0, () => { s.paint([1, 1, 1], M.GOLD); for (const q of [-.42, .42]) s.sweep([[q, 0, 0], [q, .6, 0], [q, 1.3, 0]], () => .026, 8).lathe(q, 0, 0, [[.08, 0], [.08, .04], [.04, .08]], 12); s.sweep([...Array(13)].map((_, i) => { const t = i / 6 - 1; return [t * .62, 1.3 + .16 * t ** 4, 0] }), t => .036 - .014 * Math.abs(t * 2 - 1), 8) }) }

  /* ---------- home: a sound hole, with light in it ---------- */
  const rose = (x, y, z, r) => { const at = face(x, y, z), f = air; s.paint([1, 1, 1], M.GOLD).sweep([...Array(33)].map((_, i) => { const a = i / 32 * Math.PI * 2; return at(Math.cos(a) * r, Math.sin(a) * r) }), () => .045, 8); s.paint([1, 1, 1], M.ROSE); const n = 40; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, p = [[0, 0], [Math.cos(a), Math.sin(a)], [Math.cos(b), Math.sin(b)]]; for (const q of p) s.dot(at(q[0] * r, q[1] * r), cam.v, M.ROSE, [q[0] * .5 + .5, q[1] * .5 + .5, 1]) }
    s.ring(at, r * .72, .8, 1.1).ring(at, r * .38, .8, 1.1).ring(at, r * 1.16, .7, .9); for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, e = i % 2 ? 1.36 : 1.62; if (Math.sin(a) > -.72) s.line([at(Math.cos(a) * r * 1.24, Math.sin(a) * r * 1.24), at(Math.cos(a) * r * e, Math.sin(a) * r * e)], .9, i % 2 ? .7 : 1.1) } };
  if (doorway) { const [x, z] = doorway.cell, y = doorway.y, k = doorway.k = hides([x, z], y + 1.5) ? .82 : 1, r = .5 * k; when(x, z); doorway.mid = [x, y + (r + .1) / cam.y, z]; doorway.r = r; s.paint([1, 1, 1]).bar(x - .46, y - .13, z - .46, x + .46, y, z + .46, M.TOP, 1.15, 1); under(x, z, y - .13, 2.3); rose(...doorway.mid, r) }

  /* ---------- the horn every new you comes out of ---------- */
  const sy = Ht[start], used = new Set(Object.keys(top)), gate = !L.free && [[start[0], start[1] - 1, 0], [start[0] - 1, start[1], Math.PI / 2]].find(q => !used.has(q[0] + ',' + q[1]) && !hides(q, sy + 1.7)); let porch = null;
  if (gate) { const [x, z, turn] = gate; porch = gate; when(x, z); used.add(x + ',' + z); top[[x, z]] = sy; s.paint([1, 1, 1]).bar(x - .46, sy - .13, z - .46, x + .46, sy, z + .46, M.TOP, 1.15, 1); under(x, z, sy - .13, 1.9);
    s.place(x, sy, z, turn, () => { const pts = [[0, .56, .42], [0, .56, .3], [0, .57, .16], [0, .6, .0], [0, .68, -.14]]; for (let i = 0; i <= 26; i++) { const a = -Math.PI / 2 + i / 26 * Math.PI * 3.1, r = .36 - .27 * i / 26; pts.push([Math.cos(a) * r, 1.12 + Math.sin(a) * r, -.2]) } const w = t => { const q = t * 31; return q < 4 ? .13 + .37 * Math.pow(1 - q / 4, 2.4) : .13 - .1 * (q - 4) / 27 };
      s.paint([1, 1, 1], M.GOLD).sweep(pts, w, 18); s.ball(...pts[pts.length - 1], .06, 12); s.ring((u, v) => [u, .56 + v, .425], .5, 1.6, 1.2); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; s.line([[Math.cos(a) * .49, .56 + Math.sin(a) * .49, .43], [Math.cos(a) * .22, .56 + Math.sin(a) * .22, .22]], .8, .7) } }) }

  /* ---------- tall pipes behind, wherever they do not stand in the way ---------- */
  const near = []; for (let x = -2; x <= 11; x++) for (let z = -2; z <= 9; z++) if (!used.has(x + ',' + z)) { let y = -9; for (const [k, h] of Object.entries(Ht)) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - x) + Math.abs(b - z) === 1) y = Math.max(y, h) } if (y > -9) near.push([x, z, y, rnd() + z * .25]) } near.sort((a, b) => a[3] - b[3]);
  const keep = Object.values(gates).flatMap(g => [[g.x, g.y + .7, g.z, .6], [g.x, g.y + 1.74, g.z, .42]]); if (doorway) keep.push([...doorway.mid, .8]); if (porch) keep.push([porch[0], sy + .9, porch[1], .7]); for (const [x, z, c] of cells) if (c === '*') keep.push([x, Ht[[x, z]] + .8, z - .3, .7]); else keep.push([x, Ht[[x, z]] + .4, z, .35]);
  const row = (x, y, z) => x * cam.r[0] + y * cam.r[1] + z * cam.r[2], col = (x, y, z) => x * cam.u[0] + y * cam.u[1] + z * cam.u[2], away = (x, y, z) => x * cam.v[0] + y * cam.v[1] + z * cam.v[2], clear = (x, z, y, h) => !keep.some(([a, b, c, r]) => away(x, y, z) > away(a, b, c) - .3 && Math.abs(row(x, y, z) - row(a, b, c)) < r + .4 && col(x, y - 1, z) < col(a, b, c) + r && col(x, y + h, z) > col(a, b, c) - r);
  const stand = []; for (const [x, z, y] of near) { if (stand.length >= (look.more || 0)) break; if (doorway && Math.abs(x - doorway.cell[0]) + Math.abs(z - doorway.cell[1]) < 2) continue; const X = x * cam.r[0] + z * cam.r[2], Y = y * cam.u[1] + x * cam.u[0] + z * cam.u[2]; if (X - .4 < cam.x0 || X + .4 > cam.x1) continue; const h = [2.1, 1.7, 1.35, 1, .7].find(q => Y + q * cam.y < cam.y1 + .1 && !hides([x, z], y + q, .42) && clear(x, z, y, q)); if (!h || (h < 1 && rnd() < .5)) continue; stand.push([x, z]); when(x, z); top[[x, z]] = y + h * .6;
    const n = 5, form = rnd() * 3 | 0; for (let i = 0; i < n; i++) { const t = i / (n - 1), q = h * (.52 + .48 * [Math.sin(t * Math.PI), t, 1 - t][form]), px = x - .36 + .72 * t, r = .078; pipe(px, z, y + q, r, q + 1 + 1.1 * Math.sin(t * Math.PI), q - .16 > .3 ? .3 : 0, .9); s.paint([1, 1, 1], M.GOLD).lathe(px, y + q, z, [[r + .012, -.02], [r + .012, .03], [r * .6, .07], [0, .085]], 12, true) }
    s.line([[x - .45, y + .1, z + .09], [x + .45, y + .1, z + .09]], 1.1, .9).line([[x - .45, y + .16, z + .09], [x + .45, y + .16, z + .09]], .7, .7) }

  const high = new Float32Array(24 * 24).fill(-99); for (const k in top) { const [x, z] = k.split(',').map(Number); if (x > -7 && z > -7 && x < 18 && z < 18) high[(z + 6) * 24 + x + 6] = top[k] }
  return { shape: s, air, doorway, porch, gates, mouths, high, floor: Math.min(...Object.values(Ht)) };
}
G.WORLD = { LOOK, ROAD, SIGN, view, build };
})(window);
