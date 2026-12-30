// Building blocks: every wall, arch, roof and cloak in the game is made here, from triangles.
(function (G) {
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// Surfaces the shader treats differently
const M = { STONE: 0, PATH: 1, LIGHT: 2, WATER: 3, FAR: 4 };

class Shape {
  constructor() { this.v = []; this.col = [1, 1, 1]; this.mat = 0; this.move = null }
  paint(col, mat = 0) { this.col = typeof col === 'string' ? hex(col) : col; this.mat = mat; return this }
  // draw what f draws, shifted and turned around the vertical axis
  place(x, y, z, turn, f) { const old = this.move, c = Math.round(Math.cos(turn) * 1e6) / 1e6, s = Math.round(Math.sin(turn) * 1e6) / 1e6, up = old || (p => p);
    this.move = (p, n) => up(n ? [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s] : [p[0] * c + p[2] * s + x, p[1] + y, p[2] * c - p[0] * s + z], n); f(this); this.move = old; return this }
  dot(p, n) { if (this.move) { p = this.move(p); n = this.move(n, true) } this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], this.col[0], this.col[1], this.col[2], this.mat) }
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
  // turned on a lathe: a list of [radius, height], smooth all the way around
  lathe(x, y, z, line, seg = 20) {
    for (let j = 0; j + 1 < line.length; j++) { const [r0, h0] = line[j], [r1, h1] = line[j + 1], l = Math.hypot(h1 - h0, r0 - r1) || 1, ny = (r0 - r1) / l, nr = (h1 - h0) / l;
      for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, P = (r, h, t) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r], N = t => [Math.cos(t) * nr, ny, Math.sin(t) * nr];
        const p = [P(r0, h0, a), P(r1, h1, a), P(r1, h1, b), P(r0, h0, b)], na = N(a), nb = N(b);
        if (r1 > 1e-4) { this.dot(p[0], na); this.dot(p[1], na); this.dot(p[2], nb) } if (r0 > 1e-4) { this.dot(p[0], na); this.dot(p[2], nb); this.dot(p[3], nb) } } }
    return this;
  }
  ball(x, y, z, r, seg = 14, squash = 1) { const l = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; l.push([Math.cos(a) * r, Math.sin(a) * r * squash]) } return this.lathe(x, y, z, l, seg) }
  // four sloping sides meeting in a point
  spire(x, y, z, r, h) { const c = [[-r, -r], [r, -r], [r, r], [-r, r]], l = Math.hypot(r, h); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], n = [(a[0] + b[0]) / 2 / r * h / l, r / l, (a[1] + b[1]) / 2 / r * h / l];
      this.tri([x + a[0], y, z + a[1]], [x, y + h, z], [x + b[0], y, z + b[1]], n) } this.quad([x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r], [0, -1, 0]); return this }
  // A wall along x, `deep` thick, with a round-topped opening of radius r that begins at y0 and turns at `spring`
  arch(y0, y1, half, deep, r, spring, seg = 14) {
    const d = deep / 2, pts = []; for (let i = 0; i <= seg; i++) { const a = Math.PI - i / seg * Math.PI; pts.push([Math.cos(a) * r, spring + Math.sin(a) * r]) }
    for (const s of [1, -1]) { const z = d * s, n = [0, 0, s];
      this.quad([-half, y0, z], [-r, y0, z], [-r, y1, z], [-half, y1, z], n); this.quad([r, y0, z], [half, y0, z], [half, y1, z], [r, y1, z], n);
      for (let i = 0; i < seg; i++) this.quad([pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], [pts[i + 1][0], y1, z], [pts[i][0], y1, z], n);
      this.quad([half * s, y0, -d], [half * s, y1, -d], [half * s, y1, d], [half * s, y0, d], [s, 0, 0]); this.quad([-r * s, y0, -d], [-r * s, spring, -d], [-r * s, spring, d], [-r * s, y0, d], [s, 0, 0]) }
    for (let i = 0; i < seg; i++) { const a = pts[i], b = pts[i + 1], m = [-(a[0] + b[0]) / 2 / r, -((a[1] + b[1]) / 2 - spring) / r, 0]; this.quad([a[0], a[1], -d], [a[0], a[1], d], [b[0], b[1], d], [b[0], b[1], -d], m) }
    this.quad([-half, y1, -d], [-half, y1, d], [half, y1, d], [half, y1, -d], [0, 1, 0]); return this;
  }
  // A flat round-topped opening painted on a wall that faces z
  pane(x, y, z, w, h) { const n = [0, 0, 1], r = w / 2, t = y + h - r; this.quad([x - r, y, z], [x + r, y, z], [x + r, t, z], [x - r, t, z], n);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI, b = (i + 1) / 10 * Math.PI; this.tri([x, t, z], [x + Math.cos(a) * r, t + Math.sin(a) * r, z], [x + Math.cos(b) * r, t + Math.sin(b) * r, z], n) } return this }
  // The four signs of plates and gates, lying flat. Their shapes tell them apart without colour.
  sign(k, y, r) {
    const n = [0, 1, 0], fan = p => { for (let i = 1; i + 1 < p.length; i++) this.tri([p[0][0] * r, y, p[0][1] * r], [p[i][0] * r, y, p[i][1] * r], [p[i + 1][0] * r, y, p[i + 1][1] * r], n) };
    if (k === 'a') fan([...Array(24)].map((_, i) => [Math.cos(i / 12 * Math.PI) * .95, Math.sin(i / 12 * Math.PI) * .95]));
    else if (k === 'b') fan([[0, -1.15], [1.1, .8], [-1.1, .8]]);
    else if (k === 'c') fan([[-.85, -.85], [.85, -.85], [.85, .85], [-.85, .85]]);
    else { fan([[-.75, .55], [-.62, -.2], [-.4, -.75], [0, -.98], [.4, -.75], [.62, -.2], [.75, .55]]); fan([[-1, .55], [1, .55], [1, .72], [-1, .72]]); fan([...Array(12)].map((_, i) => [Math.cos(i / 6 * Math.PI) * .24, .92 + Math.sin(i / 6 * Math.PI) * .24])) }
    return this;
  }
}
G.SHAPES = { Shape, M, hex };
})(window);
