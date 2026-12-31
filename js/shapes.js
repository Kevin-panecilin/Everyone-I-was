// Building blocks: lacquered keys, glass pipes, turned gold, folded cloth. Everything is made here, from triangles.
(function (G) {
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// The materials the shader knows. KEY: the lacquered top of a key, with an inlay (its number is in `ao`). LACQUER: its sides.
// GLASS: a pipe that can fill with light. ENAMEL and ICON: plates and the signs on them. LAMP: shines by itself.
// SILK moves in the air, by up to .49 on top of its number.
const M = { GLASS: 0, KEY: 1, LACQUER: 2, GOLD: 3, CLOTH: 4, PEARL: 5, HAIR: 6, ENAMEL: 7, ICON: 8, LAMP: 9, WATER: 10, ROSE: 11, FALL: 12, SILK: 14 };
const SIZE = 13;                                                 // floats per corner: position, normal, colour, material, wait, floor, ao
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], TAU = Math.PI * 2;

// A smooth curve through some points
function curve(pts, n = 8) {
  const out = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < n; j++) { const t = j / n, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; out.push(b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))) }
  out.push(pts[pts.length - 1]); return out;
}

class Shape {
  // wait: seconds until this part appears. floor: the height it stands on, for its reflection there; -99: none. ao: how open it is to the sky, or an extra number
  constructor() { this.v = []; this.col = [1, 1, 1]; this.mat = M.GOLD; this.move = null; this.wait = 0; this.floor = -99; this.ao = 1 }
  paint(mat, col = [1, 1, 1], ao = 1) { this.mat = mat; this.col = typeof col === 'string' ? hex(col) : col; this.ao = ao; return this }
  // draw what f draws, shifted and turned around the vertical axis
  place(x, y, z, turn, f) {
    const old = this.move, c = Math.cos(turn), s = Math.sin(turn), up = old || (p => p);
    this.move = (p, n) => up(n ? [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s] : [p[0] * c + p[2] * s + x, p[1] + y, p[2] * c - p[0] * s + z], n); f(this); this.move = old; return this;
  }
  dot(p, n, ao = this.ao, c = this.col, m = this.mat) { if (this.move) { p = this.move(p); n = this.move(n, true) } this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, this.wait, this.floor, ao) }
  tri(a, b, c, n) { this.dot(a, n); this.dot(b, n); this.dot(c, n) }
  quad(a, b, c, d, n) { this.tri(a, b, c, n); this.tri(a, c, d, n) }
  // A grid of points with a smooth normal in each: f(u, v), both from 0 to 1. round: u closes on itself.
  skin(f, nu, nv, round = false, ao = null) {
    const e = 1e-3, N = (u, v) => { const a = sub(f(round ? u + e : Math.min(1, u + e), v), f(round ? u - e : Math.max(0, u - e), v)), b = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))); return unit(cross(b, a)) };
    const g = []; for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; row.push([f(u, v), N(u, v), ao ? ao(u, v) : this.ao]) } g.push(row) }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const [a, b, c, d] = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]; for (const q of [a, b, c, a, c, d]) this.dot(...q) } return this;
  }
  // A slab with round corners and a polished edge that catches the light. top: another material for its upper face
  slab(x0, y0, z0, x1, y1, z1, { r = .07, bevel = .028, top = null, steps = 5, inlay = 0 } = {}) {
    const cx = [x1 - r, x0 + r, x0 + r, x1 - r], cz = [z1 - r, z1 - r, z0 + r, z0 + r], edge = []; for (let k = 0; k < 4; k++) for (let i = 0; i <= steps; i++) { const a = (k + i / steps) * Math.PI / 2; edge.push([cx[k], cz[k], Math.cos(a), Math.sin(a)]) }
    const rows = [[0, y0, 1, 0], [0, y1 - bevel, 1, 0]]; for (let i = 1; i <= 4; i++) { const a = i / 4 * Math.PI / 2; rows.push([bevel * (1 - Math.cos(a)), y1 - bevel + bevel * Math.sin(a), Math.cos(a), Math.sin(a)]) }
    const P = ([x, z, c, s], [e, y, h, v]) => [[x + c * (r - e), y, z + s * (r - e)], [c * h, v, s * h]], n = edge.length;
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = P(edge[i], rows[j]), b = P(edge[(i + 1) % n], rows[j]), c = P(edge[(i + 1) % n], rows[j + 1]), d = P(edge[i], rows[j + 1]), k = j ? 1 : .55; for (const [q, o] of [[a, k], [b, k], [c, 1], [a, k], [c, 1], [d, 1]]) this.dot(q[0], q[1], o) }
    const last = rows[rows.length - 1], mid = [(x0 + x1) / 2, y1, (z0 + z1) / 2], up = [0, 1, 0], m = top === null ? this.mat : top; for (let i = 0; i < n; i++) for (const p of [mid, P(edge[i], last)[0], P(edge[(i + 1) % n], last)[0]]) this.dot(p, up, inlay, this.col, m); return this;
  }
  // Turned on a lathe: a list of [radius, height]. Gentle bends are smooth, sharp ones stay edges. a0 to a1: only a part of the way around
  lathe(x, y, z, line, seg = 28, a0 = 0, a1 = TAU, ao = null) {
    const N = []; for (let j = 0; j + 1 < line.length; j++) { const [r0, h0] = line[j], [r1, h1] = line[j + 1], l = Math.hypot(h1 - h0, r0 - r1) || 1; N.push([(h1 - h0) / l, (r0 - r1) / l]) }
    const at = (j, k) => { const a = N[j], b = N[k]; if (!b || a[0] * b[0] + a[1] * b[1] < .55) return a; const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s) || 1; return [s[0] / l, s[1] / l] };
    const P = (r, h, t) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r], Q = (n, t) => [Math.cos(t) * n[0], n[1], Math.sin(t) * n[0]], o = j => ao ? ao(line[j][1], j / (line.length - 1)) : this.ao;
    for (let j = 0; j + 1 < line.length; j++) { const [r0, h0] = line[j], [r1, h1] = line[j + 1], n0 = at(j, j - 1), n1 = at(j, j + 1), k0 = o(j), k1 = o(j + 1);
      for (let i = 0; i < seg; i++) { const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
        if (r1 > 1e-4) { this.dot(P(r0, h0, a), Q(n0, a), k0); this.dot(P(r1, h1, a), Q(n1, a), k1); this.dot(P(r1, h1, b), Q(n1, b), k1) }
        if (r0 > 1e-4) { this.dot(P(r0, h0, a), Q(n0, a), k0); this.dot(P(r1, h1, b), Q(n1, b), k1); this.dot(P(r0, h0, b), Q(n0, b), k0) } } }
    return this;
  }
  ball(x, y, z, r, seg = 24, squash = 1) { const l = [], n = Math.max(6, seg >> 1); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; l.push([Math.cos(a) * r, Math.sin(a) * r * squash]) } return this.lathe(x, y, z, l, seg) }
  // A tube that follows some points. r(t) is its width along the way, flat: how much thinner it is one way than the other. closed: its ends meet
  sweep(pts, r, seg = 12, { flat = 1, closed = false } = {}) {
    const n = pts.length, before = i => pts[closed && i === 0 ? n - 2 : Math.max(0, i - 1)], after = i => pts[closed && i === n - 1 ? 1 : Math.min(n - 1, i + 1)], dir = pts.map((p, i) => unit(sub(after(i), before(i)))); let u = unit(cross(dir[0], Math.abs(dir[0][1]) > .8 ? [1, 0, 0] : [0, 1, 0])); const rings = [];
    pts.forEach((p, i) => { const d = dir[i], k = u[0] * d[0] + u[1] * d[1] + u[2] * d[2]; u = unit(add(u, d, -k)); const w = cross(d, u), t = i / (n - 1), R = r(t), slope = (r(Math.max(0, (i - 1) / (n - 1))) - r(Math.min(1, (i + 1) / (n - 1)))) / (Math.hypot(...sub(after(i), before(i))) || 1);
      rings.push([...Array(seg + 1)].map((_, j) => { const a = j / seg * TAU, c = Math.cos(a), s = Math.sin(a); return [add(add(p, u, c * R * flat), w, s * R), unit(add(add(u.map(v => v * c), w, s * flat), d, slope))] })) });
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const [a, b, c, d] = [rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]]; for (const q of [a, b, c, a, c, d]) this.dot(q[0], q[1]) } return this;
  }
  // a ring lying in the plane of p and q
  torus(c, p, q, R, r, seg = 56, sides = 12, a0 = 0, a1 = TAU) { return this.sweep([...Array(seg + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / seg; return add(add(c, p, Math.cos(a) * R), q, Math.sin(a) * R) }), typeof r === 'function' ? r : () => r, sides, { closed: a1 - a0 > 6.28 }) }
  // a flat round picture in the plane of p and q; the shader finds its place in it from the colour: x, y from -1 to 1, and `kind`
  picture(c, p, q, R, kind = 0, seg = 40) { const n = unit(cross(p, q)), old = this.col, at = (u, v) => { this.dot(add(add(c, p, u * R), q, v * R), n, this.ao, [u * .5 + .5, v * .5 + .5, kind]) }; for (let i = 0; i < seg; i++) { const a = i / seg * TAU, b = (i + 1) / seg * TAU; at(0, 0); at(Math.cos(a), Math.sin(a)); at(Math.cos(b), Math.sin(b)) } this.col = old; return this }
}
G.SHAPES = { Shape, M, hex, SIZE, curve, unit, cross, add, sub };
})(window);
