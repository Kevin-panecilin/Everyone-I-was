// Building blocks: keys, pipes, strings, bells and silk are all made here, from triangles.
(function (G) {
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// Surfaces the shader treats differently. BODY and TOP take the pigments of the level, PAINT brings its own colour,
// SILK moves in the wind (by up to .49 on top of its number), LINE is a stroke of the gold brush, always facing you.
const M = { BODY: 0, TOP: 1, LIGHT: 2, WATER: 3, ROSE: 4, PAINT: 5, GOLD: 6, MOUTH: 7, SILK: 10, LINE: 8 };
const SIZE = 11;                                                  // floats per corner: position, normal, colour, surface, wait
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

class Shape {
  constructor() { this.v = []; this.col = [1, 1, 1]; this.mat = 0; this.move = null; this.wait = 0 }   // wait: when this part is painted, in seconds
  paint(col, mat = 0) { this.col = typeof col === 'string' ? hex(col) : col; this.mat = mat; return this }
  // draw what f draws, shifted and turned around the vertical axis
  place(x, y, z, turn, f) { const old = this.move, c = Math.round(Math.cos(turn) * 1e6) / 1e6, s = Math.round(Math.sin(turn) * 1e6) / 1e6, up = old || (p => p);
    this.move = (p, n) => up(n ? [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s] : [p[0] * c + p[2] * s + x, p[1] + y, p[2] * c - p[0] * s + z], n); f(this); this.move = old; return this }
  dot(p, n, m = this.mat, c = this.col) { if (this.move) { p = this.move(p); n = this.move(n, true) } this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, this.wait) }
  tri(a, b, c, n) { this.dot(a, n); this.dot(b, n); this.dot(c, n) }
  quad(a, b, c, d, n) { this.tri(a, b, c, n); this.tri(a, c, d, n) }
  // top: another surface for the upper face
  box(x0, y0, z0, x1, y1, z1, top) {
    const m = this.mat; if (top !== undefined) this.mat = top;
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]); this.mat = m;
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]); return this;
  }
  // A stroke of gold through some points. w: how wide, b: how bright. It is drawn from `from` to `to` when the level appears.
  line(pts, w = 1, b = 1, from = 0, to = 1) {
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1]))); const all = len[len.length - 1] || 1, dir = pts.slice(1).map((p, i) => unit(sub(p, pts[i])));
    const at = (j, i) => { const o = dir[j], q = dir[i]; return q && o[0] * q[0] + o[1] * q[1] + o[2] * q[2] > .8 ? unit(add(o, q)) : o };      // round corners stay closed
    for (let i = 0; i + 1 < pts.length; i++) { const a = at(i, i - 1), z = at(i, i + 1), A = [w, b, from + (to - from) * len[i] / all], Z = [w, b, from + (to - from) * len[i + 1] / all], p = pts[i], q = pts[i + 1];
      for (const [P, D, C, m] of [[p, a, A, 8], [p, a, A, 9], [q, z, Z, 9], [p, a, A, 8], [q, z, Z, 9], [q, z, Z, 8]]) this.dot(P, D, m, C) }
    return this;
  }
  // a box with its visible edges drawn in gold
  bar(x0, y0, z0, x1, y1, z1, top, w = 1, b = 1) { this.box(x0, y0, z0, x1, y1, z1, top); this.line([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [x0, y1, z1]], w, b);
    this.line([[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]], w * .8, b * .7); return this.line([[x1, y1, z1], [x1, y0, z1]], w * .8, b * .7) }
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
  // A tube that follows some points. r(t) is its width along the way.
  sweep(pts, r, seg = 10) {
    const n = pts.length, dir = pts.map((p, i) => unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]))); let u = unit(cross(dir[0], Math.abs(dir[0][1]) > .8 ? [1, 0, 0] : [0, 1, 0])); const rings = [];
    pts.forEach((p, i) => { const d = dir[i], k = u[0] * d[0] + u[1] * d[1] + u[2] * d[2]; u = unit(add(u, d, -k)); const w = cross(d, u), R = r(i / (n - 1)), R2 = r(Math.min(1, (i + 1) / (n - 1))), R0 = r(Math.max(0, (i - 1) / (n - 1))), slope = (R0 - R2) / (Math.hypot(...sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])) || 1);
      rings.push([...Array(seg + 1)].map((_, j) => { const a = j / seg * Math.PI * 2, o = add(u.map(v => v * Math.cos(a)), w, Math.sin(a)); return [add(p, o, R), unit(add(o, d, slope))] })) });
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const [a, b, c, d] = [rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]]; for (const q of [a, b, c, a, c, d]) this.dot(q[0], q[1]) } return this;
  }
  // a round surface; at(u, v) says where a point of the unit circle lies
  disc(at, n, seg = 28) { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2; this.tri(at(0, 0), at(Math.cos(a), Math.sin(a)), at(Math.cos(b), Math.sin(b)), n) } return this }
  ring(at, r, w = 1, b = 1, seg = 40, a0 = 0, a1 = Math.PI * 2) { return this.line([...Array(seg + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / seg; return at(Math.cos(a) * r, Math.sin(a) * r) }), w, b) }
  // The four signs of plates and gates. Their shapes tell them apart without colour.
  sign(k, at, n = [0, 1, 0]) {
    const fan = p => { for (let i = 1; i + 1 < p.length; i++) this.tri(at(...p[0]), at(...p[i]), at(...p[i + 1]), n) };
    if (k === 'a') fan([...Array(28)].map((_, i) => [Math.cos(i / 14 * Math.PI) * .95, Math.sin(i / 14 * Math.PI) * .95]));
    else if (k === 'b') fan([[0, 1.15], [1.1, -.8], [-1.1, -.8]]);
    else if (k === 'c') fan([[-.85, .85], [.85, .85], [.85, -.85], [-.85, -.85]]);
    else { fan([[-.75, -.55], [-.62, .2], [-.4, .75], [0, .98], [.4, .75], [.62, .2], [.75, -.55]]); fan([[-1, -.55], [1, -.55], [1, -.72], [-1, -.72]]); fan([...Array(12)].map((_, i) => [Math.cos(i / 6 * Math.PI) * .24, -.92 - Math.sin(i / 6 * Math.PI) * .24])) }
    return this;
  }
}
G.SHAPES = { Shape, M, hex, SIZE };
})(window);
