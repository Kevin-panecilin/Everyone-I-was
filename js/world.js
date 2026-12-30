// The palaces: what every level looks like, and how its map becomes a building.
(function (G) {
const { Shape, M, hex } = G.SHAPES, R = G.RULES, { tile, same } = R;

// Each level is a little later than the one before, from dusk through the night to a golden morning.
// sky: top, middle, bottom. face: colour of surfaces that look up, toward the light and away from it.
// orb: colour, place on the screen (x, y), size; the light falls from its side. night: how much the lanterns matter.
// sea: the palace stands in water. art: an impossible triangle, [right, up, size]. with: what else stands there.
const SIGN = { a: '#f0603f', b: '#3f7cf0', c: '#2fae74', e: '#f0b93a' };
const LOOK = [
  { sky: ['#241a4d', '#76468a', '#f39a80'], face: ['#f0c3b8', '#c4718f', '#573a7c'], roof: '#46a3a8', leaf: '#3f7f7c', night: .85, stars: .4, orb: ['#ffdcb8', .2, .7, .055], with: 'garden dome spire garden flag low', birds: 5 },
  { sky: ['#0e1a49', '#2c5096', '#86a8dc'], face: ['#c6d7f4', '#7494d8', '#334690'], roof: '#f2a261', leaf: '#3b7d93', night: .95, stars: .6, orb: ['#eef3ff', .82, .8, .05], with: 'spire garden flag spire low low', birds: 3, bugs: 14 },
  { sky: ['#052a3c', '#12657a', '#7bc8b4'], face: ['#d6f0dc', '#66bcae', '#1c6272'], roof: '#f28b6a', leaf: '#2c8a72', night: .9, stars: .45, orb: ['#e9fff6', .17, .82, .04], sea: 1, with: 'spire dome garden flag garden low', birds: 4, boats: 1 },
  { sky: ['#1d0e3a', '#57265f', '#c5608a'], face: ['#f2bfcc', '#b65f90', '#532761'], roof: '#f3b65b', leaf: '#6a4a8e', night: 1, stars: .7, orb: ['#ffe6ee', .85, .72, .055], with: 'wheel spire garden flag low', bugs: 12 },
  { sky: ['#170f3c', '#432f88', '#a47ed6'], face: ['#d9caf6', '#9579d6', '#45348c'], roof: '#5cc3ae', leaf: '#4a7fa8', night: 1, stars: .85, orb: ['#f3ecff', .2, .8, .045], with: 'garden garden dome garden garden low', bugs: 26 },
  { sky: ['#050a24', '#122459', '#3c5fae'], face: ['#a9bff2', '#5876c8', '#223276'], roof: '#ff9488', leaf: '#2f6f8e', night: 1.12, stars: 1, orb: ['#f6f9ff', .8, .82, .065], art: [-4.6, 2.5, .34], with: 'spire wheel garden low low', bugs: 10 },
  { sky: ['#101642', '#3a4699', '#ab93dd'], face: ['#cfd2f8', '#7c86d6', '#3e4698'], roof: '#ffb36e', leaf: '#4a8a9e', night: 1, stars: .8, orb: ['#f5f0ff', .14, .76, .05], sea: 1, with: 'flag dome flag garden low', birds: 4, boats: 2 },
  { sky: ['#1f275e', '#6d62ae', '#eba6b8'], face: ['#eed6ee', '#a98ad0', '#57509e'], roof: '#ff9c78', leaf: '#5b8f9a', night: .85, stars: .45, orb: ['#fff1f4', .84, .8, .04], with: 'wheel garden dome spire garden', birds: 6, bugs: 8 },
  { sky: ['#3b377c', '#b06b9a', '#ffb596'], face: ['#ffdfce', '#e18e98', '#74508c'], roof: '#2f9ca2', leaf: '#4f8f86', night: .6, stars: .2, orb: ['#fff3de', .2, .6, .055], with: 'fall garden dome garden flag', birds: 6 },
  { sky: ['#5a4f98', '#e2858e', '#ffd29c'], face: ['#fff2dc', '#f2a486', '#a0658c'], roof: '#3c99a9', leaf: '#5f9a7c', night: .45, stars: .06, orb: ['#fff3d6', .8, .56, .065], sea: 1, with: 'spire garden flag garden dome', birds: 5, boats: 2 },
  { sky: ['#7b93cf', '#f8b9a2', '#ffe8bd'], face: ['#fff5e2', '#f6ba95', '#c27c91'], roof: '#3fa3b1', leaf: '#6fae78', night: .34, stars: 0, orb: ['#fff8e2', .22, .5, .075], art: [5.2, 2.7, .32], with: 'garden flag garden spire low', birds: 6, ink: '#33264f', glass: '#3a2a5c' },
  { sky: ['#7fc8e0', '#fde2b6', '#fff7dc'], face: ['#fff6e4', '#fbcb98', '#dd8f7a'], roof: '#ef6b58', leaf: '#6cb86c', night: .26, stars: 0, orb: ['#fffef2', .8, .64, .1], sea: 1, with: 'garden dome flag garden fall garden', birds: 9, boats: 3, ink: '#3d2a4a', glass: '#4b3460' },
  { sky: ['#081036', '#1c4b7e', '#62caa8'], face: ['#c4def4', '#5a87c6', '#27468a'], roof: '#ffb36e', leaf: '#2f8f86', night: 1, stars: 1, orb: ['#ecfff8', .84, .66, .05], sea: 1, with: 'dome garden spire garden flag garden', birds: 3, boats: 2, bugs: 10 }];
// The road home, for the first and the last picture
const ROAD = { n: '', T: 24, K: 40, road: 1, m: ['S...', '   .', '   ...', '     .', '     ....G'], st: { '1,0': '>', '3,1': 'v', '5,3': 'v', '6,4': '>' },
  look: { sky: ['#0b0f34', '#4a3a86', '#f08f86'], face: ['#cfc0ee', '#8f78c8', '#3d3480'], roof: '#ffa974', leaf: '#3f7f8c', night: 1.05, stars: .9, orb: ['#fff2e2', .78, .74, .07], sea: 1, art: [-5.6, .9, .5], with: 'garden spire garden dome garden low', birds: 5, boats: 2, bugs: 16 } };

const DEEP = 9, STEPS = 6, TRIM = [.93, .9, .94], DIM = [.4, .36, .5], GLOW = '#ffc868', SEA = 2.1;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function dice(seed) { let a = seed * 9301 + 49297; return () => (a = (a * 16807 + 11) % 2147483647) / 2147483647 }
const openTo = (l, p, f) => { const x = tile(l, p[0] + 1, p[1]) !== null && tile(l, p[0] - 1, p[1]) !== null, z = tile(l, p[0], p[1] + 1) !== null && tile(l, p[0], p[1] - 1) !== null; return x && !z ? 'x' : z && !x ? 'z' : f };

function build(L, Ht, look, cam) {
  const main = new Shape(), beyond = new Shape(); let s = main; const rnd = dice(G.LEVELS.indexOf(L) + 3), roof = hex(look.roof), leaf = hex(look.leaf), st = L.st || {}, floor = Math.min(...Object.values(Ht)), start = R.start(L);
  const cells = []; L.m.forEach((r, z) => [...r].forEach((c, x) => c !== ' ' && cells.push([x, z, c])));
  const G0 = cells.find(c => c[2] === 'G'), empty = (x, z) => tile(L, x, z) === null, gates = {}, lamps = [], wheels = [], falls = [], top = {};       // top: how high every cell is, for shade
  for (const k in Ht) top[k] = Ht[k] - (st[k] ? .92 : 0);
  // Would something this tall on cell c hide a tile of the path from the viewer?
  const hides = (c, h) => Object.keys(Ht).some(k => { const [x, z] = k.split(',').map(Number), dx = c[0] - x, dz = c[1] - z, lo = Math.max(0, Math.max(dx, dz) - .95), hi = Math.min(dx, dz) + .95; return hi > lo && Ht[k] + lo < h });
  // Would something this tall on cell b hide a point at height y on cell a?
  const covers = (b, h, a, y) => { const dx = b[0] - a[0], dz = b[1] - a[1], lo = Math.max(0, Math.max(dx, dz) - .95), hi = Math.min(dx, dz) + .95; return hi > lo && y + lo < h };
  const when = (x, z) => { s.wait = Math.min(1.5, Math.hypot(x - start[0], z - start[1]) * .13) };
  let doorway = null, porch = null; if (G0) { const [x, z] = G0; doorway = { tile: [x, z], y: Ht[[x, z]], ...(empty(x, z - 1) ? { cell: [x, z - 1], turn: 0 } : { cell: [x - 1, z], turn: Math.PI / 2 }) }; top[doorway.cell] = doorway.y }

  /* ---------- parts ---------- */
  // whatever is on a wall you can see; f draws it facing z, with 0 in the middle of the wall
  const wall = (x, z, turn, f) => s.place(x, 0, z, turn, f);
  const pane = (y, w, h, lit, out, x = 0) => { s.paint(TRIM).pane(x, y - .03, out + .004, w + .07, h + .07); s.paint(lit ? GLOW : DIM, lit ? M.LIGHT : M.STONE).pane(x, y, out + .009, w, h) };
  // ivy: thin threads of uneven length with small leaves on both sides
  const vine = (y, out, wide) => { const n = 5 + (rnd() * 4 | 0), hue = leaf.map(c => c * (.9 + rnd() * .25)); for (let i = 0; i < n; i++) { const a = -wide / 2 + wide * (i + .5) / n + (rnd() - .5) * .05, long = (.35 + rnd() * .9) * (1 - .5 * Math.abs(i / (n - 1) - .3)); s.paint(hue.map(c => c * .8)).quad([a - .006, y - long, out + .004], [a + .006, y - long, out + .004], [a + .009, y, out + .004], [a - .009, y, out + .004], [0, 0, 1]);
    for (let b = .03, q = i; b < long; b += .062, q++) { const r = .034 * (1 - b / long * .55), e = q % 2 ? 1 : -1, x = a + e * r * .7, z = out + .012 + (q % 3) * .004; s.paint(hue.map(c => c * (.86 + (q * 7 % 5) * .08))); s.tri([a, y - b + r * .5, z], [x + e * r, y - b - r * .1, z], [a, y - b - r, z], [e * .3, .35, .9]); s.tri([a, y - b + r * .5, z], [x + e * r * .2, y - b + r * .75, z], [x + e * r, y - b - r * .1, z], [e * .3, .5, .8]) } } };
  // A tower under a tile. It joins its neighbours, so that a row of tiles stands on one wall.
  function body(x, z, y, sides, plain) {
    const low = y - DEEP, foot = y - 1.9 - rnd() * 1.3, e = (dx, dz) => top[[x + dx, z + dz]] !== undefined ? .5 : .46, a = [e(-1, 0), e(0, -1), e(1, 0), e(0, 1)]; s.paint([1, 1, 1]).box(x - a[0], foot, z - a[1], x + a[2], y, z + a[3]).box(x - a[0] - .02, low, z - a[1] - .02, x + a[2] + .02, foot, z + a[3] + .02);
    s.paint(TRIM).box(x - a[0] - .045, foot - .08, z - a[1] - .045, x + a[2] + .045, foot + .05, z + a[3] + .045);
    if (plain) return; sides.forEach(turn => { const w = rnd(), at = y - 1 - rnd() * .45, out = turn ? a[2] : a[3]; wall(x, z, turn, () => {
      if (w > .72) pane(at, .2, .44, true, out); else if (w > .5) pane(at + .05, .2, .4, false, out); else if (w > .34) { pane(at, .12, .34, rnd() > .5, out, -.13); pane(at, .12, .34, rnd() > .5, out, .13) } else if (w > .22) { s.paint(TRIM).eye(0, at + .2, out + .004, .17).paint(GLOW, M.LIGHT).eye(0, at + .2, out + .009, .12); s.paint(TRIM).box(-.012, at + .08, out + .01, .012, at + .32, out + .02).box(-.12, at + .188, out + .01, .12, at + .212, out + .02) }
      if (rnd() > .66) vine(y - .05, out, .7); if (rnd() > .6) pane(foot - .95, .15, .34, rnd() > .4, out + .02) }) });
  }
  // A free tower with a roof. far: only a shape in the haze
  function spire(x, z, y, tall, kind, far) {
    const m = far ? M.FAR : M.STONE, r = .23 + rnd() * .1, t = y + tall, k = kind || 'dome spire battle'.split(' ')[rnd() * 3 | 0], from = s.v.length; s.paint([1, 1, 1], m).box(x - r, y - (far ? 4.5 : DEEP), z - r, x + r, t, z + r); if (far) for (let i = from; i < s.v.length; i += 11) if (s.v[i + 1] < y - 1) s.v[i + 9] += .45; s.paint(TRIM, m).box(x - r - .05, t - .1, z - r - .05, x + r + .05, t, z + r + .05).box(x - r - .03, t - .95, z - r - .03, x + r + .03, t - .89, z + r + .03);
    if (!far) for (const turn of [0, Math.PI / 2]) wall(x, z, turn, () => { pane(t - .72, .15, .4, rnd() > .4, r); if (rnd() > .5) pane(t - 1.7, .13, .3, rnd() > .5, r) });
    if (k === 'dome') { s.paint(TRIM, m).lathe(x, t, z, [[r * .92, 0], [r * .92, .08]], 24); s.paint(roof, m).onion(x, t + .08, z, r * 1.06, .62 + rnd() * .16) }
    else if (k === 'spire') s.paint(roof, m).spire(x, t, z, r + .05, .7 + rnd() * .5);
    else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.paint([1, 1, 1], m).box(x + a * r - .07, t, z + b * r - .07, x + a * r + .07, t + .15, z + b * r + .07);
    return t;
  }
  const pennant = (x, y, z, long = .62) => { s.paint('#4a3a5c').box(x - .014, y, z - .014, x + .014, y + .95, z + .014); s.paint(roof).place(x, y + .78, z, Math.PI / 4, () => s.flag(.015, 0, 0, long, .26)) };
  function house(d) {
    const [x, z] = d.cell, y = d.y, k = !hides([x, z], y + 1.5) ? 1 : .74; d.k = k; when(x, z);
    s.place(x, y, z, d.turn, () => { const w = .42 * k, h = .8 * k; s.paint([1, .97, .94]).box(-w, 0, -w, w, h, w - .02); s.paint(TRIM).box(-w - .035, h - .06, -w - .035, w + .035, h, w + .015).box(-w - .04, 0, -w - .04, w + .04, .06, w + .02).box(-.2 * k, 0, w, .2 * k, .035, w + .1);
      s.paint(roof).spire(0, h, -.01, w + .1, .72 * k); s.paint(TRIM).box(w * .3, h + .1, -w * .6, w * .3 + .13 * k, h + .62 * k, -w * .6 + .13 * k).box(w * .3 - .02, h + .58 * k, -w * .6 - .02, w * .3 + .15 * k, h + .64 * k, -w * .6 + .15 * k);
      s.paint([.8, .76, .84]).pane(0, .06, w - .012, .36 * k, .66 * k); s.paint('#ffd98c', M.LIGHT).pane(0, .06, w - .006, .28 * k, .59 * k); for (const q of [-1, 1]) s.place(0, 0, 0, q * Math.PI / 2, () => { s.paint(TRIM).pane(0, .27 * k, w + .003, .23 * k, .36 * k).paint(GLOW, M.LIGHT).pane(0, .3 * k, w + .008, .16 * k, .28 * k) }) });
  }

  /* ---------- the path ---------- */
  for (const [x, z, c] of cells) {
    when(x, z); const y = Ht[[x, z]], stair = st[[x, z]], sides = []; if (empty(x + 1, z) || Ht[[x + 1, z]] < y - .5) sides.push(Math.PI / 2); if (empty(x, z + 1) || Ht[[x, z + 1]] < y - .5) sides.push(0);
    const run = openTo(L, [x, z], ''), hue = L.free ? (d => [0, 1, 2].map(i => .82 + .18 * Math.cos(d * .42 + i * 2.1)))(G.MUSIC.rise(L, [x, z])) : [1, 1, 1];
    if (stair) { const d = R.FALL[stair]; for (let i = 0; i < STEPS; i++) { const a = -.5 + i / STEPS, b = a + 1 / STEPS, h = y - i / STEPS - .5 / STEPS; s.paint([1, 1, 1]); d[0] ? s.box(x + a, y - 1.6, z - .5, x + b, h, z + .5, M.PATH) : s.box(x - .5, y - 1.6, z + a, x + .5, h, z + b, M.PATH) } body(x, z, y - 1.2, sides); continue }
    if (c === '~') { // a channel between two low walls, spilling over the edge
      const along = openTo(L, [x, z], 'x') === 'x'; s.place(x, 0, z, along ? 0 : Math.PI / 2, () => { s.paint([1, 1, 1]).box(-.5, y - .75, -.5, .5, y - .5, .5); s.box(-.5, y - .75, -.5, .5, y, -.4).box(-.5, y - .75, .4, -.3, y, .5).box(.3, y - .75, .4, .5, y, .5); s.paint([1, 1, 1], M.WATER).box(-.5, y - .5, -.4, .5, y - .16, .41); s.box(-.3, y - DEEP, .4, .3, y - .16, .53) });
      falls.push(along ? [x, z + .55] : [x + .55, z]); s.paint([1, 1, 1]).box(x - .5, y - DEEP, z - .47, x + .5, y - .75, z + .47); continue }
    s.paint(hue).box(x - .5, y - .16, z - .5, x + .5, y, z + .5, M.PATH); s.paint(TRIM).box(x - .53, y - .24, z - .53, x + .53, y - .16, z + .53); s.paint([.84, .8, .88]).box(x - .49, y - .3, z - .49, x + .49, y - .24, z + .49);
    if ((c === '.' || c === 'n' || c === 'v') && run && !L.free) { // a bridge: tall arches you can see through
      const deep = y - 2.7 - rnd() * .3; s.place(x, 0, z, run === 'x' ? 0 : Math.PI / 2, () => { s.paint([1, 1, 1]).arch(y - DEEP, y - .3, .5, .8, .36, y - .98); s.paint(TRIM).arch(deep, deep + .6, .5, .7, .36, deep + .1) });
    } else body(x, z, y - .3, sides);
    if (c === 'v' || c === '>') s.paint([.55, .5, .68]).place(x, y + .004, z, c === 'v' ? 0 : Math.PI / 2, () => { for (const o of [-.16, .1]) { s.quad([-.2, 0, o - .08], [0, 0, o + .1], [0, 0, o + .19], [-.2, 0, o + .01], [0, 1, 0]); s.quad([.2, 0, o - .08], [.2, 0, o + .01], [0, 0, o + .19], [0, 0, o + .1], [0, 1, 0]) } });
    if (c === 'S') s.paint([.7, .66, .8]).lathe(x, y + .003, z, [[.33, 0], [.29, .001]], 40).lathe(x, y + .003, z, [[.24, 0], [.225, .001]], 40);
    if (R.isGate(c)) { const ks = c === 'D' ? ['a', 'b'] : [c.toLowerCase()], axis = openTo(L, [x, z], 'x'), turn = axis === 'x' ? Math.PI / 2 : 0; gates[[x, z]] = { x, z, y, c, ks, turn, open: 0, wait: s.wait };
      s.place(x, y, z, turn, () => { s.paint([1, 1, 1]).arch(0, 1.2, .48, .2, .35, .7, 18); s.paint(TRIM).box(-.52, 1.2, -.14, .52, 1.28, .14).box(-.51, 0, -.13, -.33, .09, .13).box(.33, 0, -.13, .51, .09, .13).box(-.505, .66, -.12, -.335, .71, .12).box(.335, .66, -.12, .505, .71, .12); s.paint([1, 1, 1]).box(-.52, 1.4, -.1, -.4, 1.5, .1).box(.4, 1.4, -.1, .52, 1.5, .1);
        ks.forEach((k, i) => { const w = ks.length > 1 ? .52 : 1.04; s.paint(SIGN[k]).box(-.52 + i * w, 1.28, -.14, -.52 + (i + 1) * w, 1.4, .14) }) }) }
    if (c === '*') s.place(x, y, z, openTo(L, [x, z], tile(L, x + 1, z) !== null || tile(L, x - 1, z) !== null ? 'x' : 'z') === 'x' ? Math.PI / 2 : 0, () => { s.paint([1, 1, 1]).box(-.45, 0, -.055, -.34, 1.3, .055).box(.34, 0, -.055, .45, 1.3, .055); s.paint(TRIM).box(-.48, 0, -.085, -.31, .08, .085).box(.31, 0, -.085, .48, .08, .085); s.paint(SIGN.e).box(-.52, 1.3, -.08, .52, 1.38, .08); s.paint(roof).spire(-.395, 1.38, 0, .07, .16).spire(.395, 1.38, 0, .07, .16) });
    // small posts that light up when somebody has passed
    if (c === '.' && !L.free && (x * 3 + z * 5) % 4 !== 1) { const px = x - .43, pz = z - .43; s.paint('#4a3a5c').box(px - .018, y, pz - .018, px + .018, y + .4, pz + .018).box(px - .05, y + .4, pz - .05, px + .05, y + .42, pz + .05).box(px - .045, y + .53, pz - .045, px + .045, y + .55, pz + .045); lamps.push({ x: px, y: y + .475, z: pz, tile: [x, z], wait: s.wait }) }
  }
  if (doorway) { house(doorway); body(...doorway.cell, doorway.y, [0, Math.PI / 2]) }
  // the dark door behind the first tile, where each new you comes from
  const sy = Ht[start], used = new Set(Object.keys(top)), gate = !L.free && [[start[0], start[1] - 1, 0], [start[0] - 1, start[1], Math.PI / 2]].find(q => !used.has(q[0] + ',' + q[1]) && !hides(q, sy + 1.9));
  if (gate) { const [x, z, turn] = gate; porch = gate; when(x, z); used.add(x + ',' + z); top[[x, z]] = sy + 1.25;
    s.place(x, sy, z, turn, () => { s.paint([1, 1, 1]).box(-.44, 0, -.44, .44, 1.25, .44); s.paint(TRIM).box(-.5, 1.25, -.5, .5, 1.35, .5).lathe(0, 1.35, 0, [[.38, 0], [.38, .1]], 28); s.paint(roof).onion(0, 1.45, 0, .42, .72); s.paint(TRIM).pane(0, 0, .444, .52, .92); s.paint([.2, .16, .32]).pane(0, 0, .449, .4, .82); s.place(0, 0, 0, Math.PI / 2, () => pane(.35, .2, .46, true, .44)).place(0, 0, 0, -Math.PI / 2, () => pane(.35, .2, .46, true, .44)) }); body(x, z, sy, [0, Math.PI / 2]) }

  /* ---------- more of the palace, wherever it does not stand in the way ---------- */
  const near = []; for (let x = -3; x <= 12; x++) for (let z = -3; z <= 10; z++) if (!used.has(x + ',' + z)) { let y = -9; for (const [k, h] of Object.entries(Ht)) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - x) + Math.abs(b - z) === 1) y = Math.max(y, h) } if (y > -9) near.push([x, z, y]) }
  const tall = p => p[0] * cam.u[0] + p[1] * cam.u[1] + p[2] * cam.u[2], fits = (x, z, h) => !hides([x, z], h) && !wheels.some(w => covers([x, z], h, w.cell, w.y - .35)) && tall([x, h, z]) < cam.high + .25, far = (x, z) => !doorway || Math.abs(x - doorway.cell[0]) + Math.abs(z - doorway.cell[1]) > 1;
  const take = (h, up, also = () => true) => { const o = near.map((n, i) => ({ i, n, r: rnd() + (up ? (n[0] + n[1]) * .08 : -(n[0] + n[1]) * .05) })).sort((a, b) => a.r - b.r).find(({ n }) => fits(n[0], n[1], n[2] + h) && far(n[0], n[1]) && also(n)); return o && near.splice(o.i, 1)[0] };
  const garden = (x, z, y) => { top[[x, z]] = y; s.paint(leaf.map(c => c * .5 + .42)).box(x - .46, y - .02, z - .46, x + .46, y + .05, z + .46); s.paint(TRIM).box(x - .52, y - .1, z - .52, x + .52, y - .01, z + .52); body(x, z, y - .1, [0, Math.PI / 2]); const n = 1 + (rnd() * 3 | 0); [[-.18, -.2], [.2, -.12], [-.06, .2]].slice(0, n).forEach(([a, b], i) => s.cypress(x + a, y + .05, z + b, .62 + rnd() * .5 - i * .1, leaf.map(c => c * (.82 + rnd() * .36)))) };
  for (const what of (look.with || '').split(' ').filter(Boolean)) {
    if (what === 'low') { const p = near.map((n, i) => [n, i]).sort(() => rnd() - .5).find(([n]) => !hides([n[0], n[1]], n[2] - .35)); if (p) { near.splice(p[1], 1); when(p[0][0], p[0][1]); spire(p[0][0], p[0][1], p[0][2] - 2.2, .75 + rnd() * .5) } continue }
    if (what === 'garden') { const p = take(1.25, true) || take(.9, true); if (p) { when(p[0], p[1]); garden(...p) } else { const q = near.findIndex(n => !hides([n[0], n[1]], n[2] - .1)); if (q >= 0) { const [x, z, y] = near.splice(q, 1)[0]; when(x, z); garden(x, z, y - 1.4) } } continue }
    if (what === 'wheel' || what === 'fall') { const clear = n => !Object.values(gates).some(g => covers([g.x, g.z], g.y + 1.45, n, n[2] - .5)) && !cells.some(c => covers(c, Ht[[c[0], c[1]]] + .3, n, n[2] - .4)), p = take(.35, false, clear) || take(-.1, false, clear) || take(.35, false) || take(-.1, false); if (!p) continue; const [x, z, y] = p, h = y + (fits(x, z, y + 1) ? .9 : .3); when(x, z); top[[x, z]] = h; body(x, z, h - .12, [], true); s.paint(TRIM).box(x - .52, h - .12, z - .52, x + .52, h, z + .52);
      if (what === 'wheel') { const turn = look.orb[1] > .5 ? Math.PI / 2 : 0; wheels.push({ cell: [x, z], x: x + (turn ? .53 : 0), y: h - .72, z: z + (turn ? 0 : .53), turn, wait: s.wait }); if (!hides([x, z], h + .7)) s.paint(roof).spire(x, h, z, .56, .98); else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) s.paint([1, 1, 1]).box(x + a * .43 - .09, h, z + b * .43 - .09, x + a * .43 + .09, h + .13, z + b * .43 + .09) }
      else { s.paint([1, 1, 1], M.WATER).box(x - .36, h - .1, z - .36, x + .36, h + .01, z + .53); s.box(x - .3, h - DEEP, z + .47, x + .3, h + .01, z + .56); s.paint(TRIM).box(x - .46, h, z - .46, x + .46, h + .14, z - .36).box(x - .46, h, z - .36, x - .36, h + .14, z + .46).box(x + .36, h, z - .36, x + .46, h + .14, z + .46); falls.push([x, z + .58]) } continue }
    const h = 1.1 + rnd() * 1.7, p = take(h + .9, false) || take(1.6, false); if (!p) continue; when(p[0], p[1]); const t = fits(p[0], p[1], p[2] + h + .9) ? h : .7, y = spire(p[0], p[1], p[2], t, what === 'flag' ? 'battle' : what); if (what === 'flag') pennant(p[0], y, p[1]);
  }
  // other monuments, far off in the haze
  s = beyond; s.wait = .4; const at = (a, b, d) => [0, 1, 2].map(j => cam.mid[j] + cam.r[j] * a + cam.u[j] * b - cam.v[j] * d);
  for (const [a, b, n] of [[-9.4, -3.4, 3], [10.2, -2.6, 3], [-7.2, -3, 1], [7.7, -2.4, 2], [-13.6, -1.6, 3], [14.2, -3.4, 3], [-18, -2.8, 3], [18.4, -2, 3]]) for (let i = 0; i < n; i++) { const p = at(a + (i - 1) * .74 + rnd() * .2, b + rnd() * 1.6 - i * .3, 26); spire(p[0], p[2], p[1], .5, '', true) }
  if (look.art) { // Three beams that go right, up and toward you, and still meet where they began. It only closes from here.
    const [a, b, u] = look.art, n = 5, p = at(a, b, 24), E = .004, beam = (q, w) => s.box(p[0] + q[0] * u, p[1] + q[1] * u, p[2] + q[2] * u, p[0] + w[0] * u, p[1] + w[1] * u, p[2] + w[2] * u); s.paint([1, 1, 1], M.ART); beam([0, 0, 0], [n + 1, 1, 1]); beam([n, 0, 0], [n + 1, n + 1, 1]); beam([n, n, 0], [n + 1, n + 1, n + 1]);
    const q = [0, 1, 2].map(i => p[i] + n * u + E), k = u * 2.4; s.quad([q[0], q[1] + u, q[2]], [q[0], q[1] + u, q[2] + u], [q[0] + k, q[1] + u, q[2] + u], [q[0] + k, q[1] + u, q[2]], [0, 1, 0]); s.quad([q[0], q[1], q[2] + u], [q[0] + k, q[1], q[2] + u], [q[0] + k, q[1] + u, q[2] + u], [q[0], q[1] + u, q[2] + u], [0, 0, 1]) }
  const high = new Float32Array(24 * 24).fill(-99); for (const k in top) { const [x, z] = k.split(',').map(Number); if (x > -7 && z > -7 && x < 18 && z < 18) high[(z + 6) * 24 + x + 6] = top[k] }
  return { shape: main, beyond, doorway, porch, gates, lamps, wheels, falls, floor, high, sea: look.sea ? floor - SEA : null };
}
G.WORLD = { LOOK, ROAD, SIGN, build };
})(window);
