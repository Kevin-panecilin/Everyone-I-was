// Building blocks: every wall, arch, roof, tree and cloak in the game is made here, from triangles.
(function (G) {
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// Surfaces the shader treats differently. CLOTH moves in the wind, by up to .49 on top of its number.
const M = { STONE: 0, PATH: 1, LIGHT: 2, WATER: 3, FAR: 4, CLOTH: 5, ART: 6 };
const SIZE = 11;                                                  // floats per corner: position, normal, colour, surface, wait

class Shape {
  constructor() { this.v = []; this.col = [1, 1, 1]; this.mat = 0; this.move = null; this.wait = 0 }   // wait: when this part rises, in seconds
  paint(col, mat = 0) { this.col = typeof col === 'string' ? hex(col) : col; this.mat = mat; return this }
  // draw what f draws, shifted and turned around the vertical axis
  place(x, y, z, turn, f) { const old = this.move, c = Math.round(Math.cos(turn) * 1e6) / 1e6, s = Math.round(Math.sin(turn) * 1e6) / 1e6, up = old || (p => p);
    this.move = (p, n) => up(n ? [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s] : [p[0] * c + p[2] * s + x, p[1] + y, p[2] * c - p[0] * s + z], n); f(this); this.move = old; return this }
  dot(p, n, m = this.mat) { if (this.move) { p = this.move(p); n = this.move(n, true) } this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], this.col[0], this.col[1], this.col[2], m, this.wait) }
  tri(a, b, c, n) { this.dot(a, n); this.dot(b, n); this.dot(c, n) }
  quad(a, b, c, d, n) { this.tri(a, b, c, n); this.tri(a, c, d, n) }
  // top: another surface for the upper face
  box(x0, y0, z0, x1, y1, z1, top) {
    const m = this.mat; if (top !== undefined) this.mat = top;
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]); this.mat = m;
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]); return this;
  }
  // turned on a lathe: a list of [radius, height], smooth all the way around; round: also smooth from ring to ring
  lathe(x, y, z, line, seg = 20, round = false) {
    const N = []; for (let j = 0; j + 1 < line.length; j++) { const [r0, h0] = line[j], [r1, h1] = line[j + 1], l = Math.hypot(h1 - h0, r0 - r1) || 1; N.push([(h1 - h0) / l, (r0 - r1) / l]) }
    const at = (j, k) => { if (!round) return N[j]; const a = N[Math.max(0, k - 1)], b = N[Math.min(N.length - 1, k)], s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s) || 1; return [s[0] / l, s[1] / l] };
    for (let j = 0; j + 1 < line.length; j++) { const [r0, h0] = line[j], [r1, h1] = line[j + 1], n0 = at(j, j), n1 = at(j, j + 1);
      for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, P = (r, h, t) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r], Q = (n, t) => [Math.cos(t) * n[0], n[1], Math.sin(t) * n[0]];
        if (r1 > 1e-4) { this.dot(P(r0, h0, a), Q(n0, a)); this.dot(P(r1, h1, a), Q(n1, a)); this.dot(P(r1, h1, b), Q(n1, b)) }
        if (r0 > 1e-4) { this.dot(P(r0, h0, a), Q(n0, a)); this.dot(P(r1, h1, b), Q(n1, b)); this.dot(P(r0, h0, b), Q(n0, b)) } } }
    return this;
  }
  ball(x, y, z, r, seg = 14, squash = 1) { const l = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; l.push([Math.cos(a) * r, Math.sin(a) * r * squash]) } return this.lathe(x, y, z, l, seg, true) }
  // an onion dome with its small golden point
  onion(x, y, z, r, h, tip = '#ffd98a') {
    const col = this.col, m = this.mat, line = []; for (let i = 0; i <= 12; i++) { const t = i / 12; line.push([r * (t < .3 ? .86 + .3 * Math.sin(t / .3 * Math.PI / 2) * .5 : (.86 + .15) * Math.pow(Math.cos((t - .3) / .7 * Math.PI / 2), .85) * (1 - .12 * Math.sin((t - .3) / .7 * Math.PI))), h * t]) } line[12][0] = 0;
    this.lathe(x, y, z, line, 24, true); this.paint(tip, m === M.FAR ? m : M.STONE).lathe(x, y + h * .96, z, [[.022, 0], [.012, .1], [.045, .13], [.012, .17], [0, .3]], 10); return this.paint(col, m);
  }
  // four sloping sides meeting in a point
  spire(x, y, z, r, h) { const c = [[-r, -r], [r, -r], [r, r], [-r, r]], l = Math.hypot(r, h); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], n = [(a[0] + b[0]) / 2 / r * h / l, r / l, (a[1] + b[1]) / 2 / r * h / l];
      this.tri([x + a[0], y, z + a[1]], [x, y + h, z], [x + b[0], y, z + b[1]], n) } this.quad([x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r], [0, -1, 0]); return this }
  // A wall along x, `deep` thick, with a round-topped opening of radius r that begins at y0 and turns at `spring`
  arch(y0, y1, half, deep, r, spring, seg = 16) {
    const d = deep / 2, pts = []; for (let i = 0; i <= seg; i++) { const a = Math.PI - i / seg * Math.PI; pts.push([Math.cos(a) * r, spring + Math.sin(a) * r]) }
    for (const s of [1, -1]) { const z = d * s, n = [0, 0, s];
      this.quad([-half, y0, z], [-r, y0, z], [-r, y1, z], [-half, y1, z], n); this.quad([r, y0, z], [half, y0, z], [half, y1, z], [r, y1, z], n);
      for (let i = 0; i < seg; i++) this.quad([pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], [pts[i + 1][0], y1, z], [pts[i][0], y1, z], n);
      this.quad([half * s, y0, -d], [half * s, y1, -d], [half * s, y1, d], [half * s, y0, d], [s, 0, 0]); this.quad([-r * s, y0, -d], [-r * s, spring, -d], [-r * s, spring, d], [-r * s, y0, d], [s, 0, 0]) }
    for (let i = 0; i < seg; i++) { const a = pts[i], b = pts[i + 1], m = [-(a[0] + b[0]) / 2 / r, -((a[1] + b[1]) / 2 - spring) / r, 0]; this.quad([a[0], a[1], -d], [a[0], a[1], d], [b[0], b[1], d], [b[0], b[1], -d], m) }
    this.quad([-half, y1, -d], [-half, y1, d], [half, y1, d], [half, y1, -d], [0, 1, 0]); return this;
  }
  // A flat opening with a pointed, softly curved top, on a wall that faces z
  pane(x, y, z, w, h) { const n = [0, 0, 1], r = w / 2, t = y + h - r * 1.25; this.quad([x - r, y, z], [x + r, y, z], [x + r, t, z], [x - r, t, z], n);
    const side = []; for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI / 2; side.push([Math.cos(a) * r, Math.sin(a) * r * 1.02 + (i / 7) ** 3 * r * .23]) }
    for (const s of [1, -1]) for (let i = 0; i < 7; i++) this.tri([x, t, z], [x + s * side[i][0], t + side[i][1], z], [x + s * side[i + 1][0], t + side[i + 1][1], z], n); return this }
  // a round opening
  eye(x, y, z, r, seg = 18) { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2; this.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], [0, 0, 1]) } return this }
  // A pennant along x. It swings more the further it is from its pole.
  flag(x, y, z, long, high) { const n = [0, 0, 1], k = 9, P = i => [[x + long * i / k, y + high * (1 - i / k) * .5, z], [x + long * i / k, y - high * (1 - i / k) * .5, z]];
    for (let i = 0; i < k; i++) { const [a, b] = P(i), [c, d] = P(i + 1), m = j => M.CLOTH + .45 * j / k; this.dot(a, n, m(i)); this.dot(b, n, m(i)); this.dot(d, n, m(i + 1)); this.dot(a, n, m(i)); this.dot(d, n, m(i + 1)); this.dot(c, n, m(i + 1)) } return this }
  // a slim cypress
  cypress(x, y, z, h, leaf) { return this.paint('#5a4358').box(x - .02, y, z - .02, x + .02, y + .12, z + .02).paint(leaf).lathe(x, y + .08, z, [[0, 0], [.1 * h, .05 * h], [.135 * h, .24 * h], [.115 * h, .5 * h], [.06 * h, .82 * h], [0, h]], 12, true) }
  // The four signs of plates and gates, lying flat. Their shapes tell them apart without colour.
  sign(k, y, r) {
    const n = [0, 1, 0], fan = p => { for (let i = 1; i + 1 < p.length; i++) this.tri([p[0][0] * r, y, p[0][1] * r], [p[i][0] * r, y, p[i][1] * r], [p[i + 1][0] * r, y, p[i + 1][1] * r], n) };
    if (k === 'a') fan([...Array(28)].map((_, i) => [Math.cos(i / 14 * Math.PI) * .95, Math.sin(i / 14 * Math.PI) * .95]));
    else if (k === 'b') fan([[0, -1.15], [1.1, .8], [-1.1, .8]]);
    else if (k === 'c') fan([[-.85, -.85], [.85, -.85], [.85, .85], [-.85, .85]]);
    else { fan([[-.75, .55], [-.62, -.2], [-.4, -.75], [0, -.98], [.4, -.75], [.62, -.2], [.75, .55]]); fan([[-1, .55], [1, .55], [1, .72], [-1, .72]]); fan([...Array(12)].map((_, i) => [Math.cos(i / 6 * Math.PI) * .24, .92 + Math.sin(i / 6 * Math.PI) * .24])) }
    return this;
  }
}
G.SHAPES = { Shape, M, hex, SIZE };
})(window);
