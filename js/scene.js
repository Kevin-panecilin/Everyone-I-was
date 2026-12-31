// The view. An instrument of lacquer, glass and gold hangs in the dark, and sound is what lights it up: every step sends out a ring,
// runs down the pipes under its key, and sets one of the five strings behind it trembling.
// One frame: shadows, the air behind, mirror images, then the instrument and everyone on it, silk and small lights, and the glow around it all.
(function (G) {
const { Shape, M, hex, SIZE, curve } = G.SHAPES, { LOOK, ROAD, SIGN, PARTS } = G.WORLD, R = G.RULES, S = G.LIGHT, { same, at, tile } = R;
const LAMP = ['#ffb95c', '#ff85a8', '#62d8e8', '#ad92ff', '#a6e28c'], CLOAK = ['#e08a2c', '#cf3f70', '#1c8fae', '#6a4fd0', '#4d9a4c'];
const lin = c => (typeof c === 'string' ? hex(c) : c).map(v => Math.pow(v, 2.2)), lamp = LAMP.map(lin), cloak = CLOAK.map(lin), sign = Object.fromEntries(Object.entries(SIGN).map(([k, v]) => [k, lin(v)]));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), norm = a => { const l = Math.hypot(...a); return a.map(v => v / l) }, smooth = t => t * t * (3 - 2 * t);
const GOLD = lin('#ffd08a'), WHITE = [1, 1, 1];

/* ---------- plumbing ---------- */
let cv, gl, P = {}, mesh = {}, tex = {}, target = null, shade = null, inst, silk, W = 0, H = 0, dpr = 1, lost = false, grade = 0, slow = 0, deep = null;
let L, Ht = {}, look = LOOK[0], here = null, from = null, born = -99, clock = 0, sink = null, box = { top: 120, bottom: 200 }, words = { left: 0, right: 0, top: 0, bottom: 0 }, calm = false, cam = null;
let press = {}, face = [], rings = [], sent = [], bits = [], notes = [], lastStep = {}, beats = {}, pluck = [], glory = 0, stave = [.4, 1, 0, 0];
const trailPx = new Uint8Array(16 * 16 * 4), beatPx = new Uint8Array(16 * 16 * 4), sprites = new Float32Array(900 * 9), strip = new Float32Array(90000); let count = 0, woven = 0;
function program(vs, fs) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
  gl.linkProgram(p); const u = { p }; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name) } return u;
}
function upload(s) {
  const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 4, 36]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, SIZE * 4, o) }); gl.bindVertexArray(null); return { vao, b, n: s.v.length / SIZE };
}
const free = m => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.b) } };
const picture = (w, h, [inner, format, type], filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t };
const frameFor = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f }, sheetOf = (w, h) => { const t = picture(w, h, deep, gl.LINEAR); return { w, h, t, f: frameFor(t) } };
function init(canvas, still) {
  cv = canvas; calm = still; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true }); cv.addEventListener('webglcontextrestored', () => { lost = false; here = target = null; setup(); if (L) { resize(); build() } });
  setup(); return true;
}
function setup() {
  // Light is kept in half floats where the device can paint into them, and that is nearly everywhere
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); deep = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT]; { const t = picture(4, 4, deep, gl.LINEAR), f = frameFor(t); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) deep = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; gl.deleteFramebuffer(f); gl.deleteTexture(t) }
  P = { main: program(S.VS, S.FS), dark: program(S.VS, S.DARK), air: program(S.BVS, S.AIR), back: program(S.BVS, S.BACK), glow: program(S.GVS, S.GFS), silk: program(S.RVS, S.RFS), down: program(S.BVS, S.DOWN), up: program(S.BVS, S.UP), last: program(S.BVS, S.LAST) };
  const bytes = [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE]; tex = { trail: picture(16, 16, bytes, gl.NEAREST), beat: picture(16, 16, bytes, gl.NEAREST), none: picture(1, 1, bytes, gl.NEAREST), high: picture(24, 24, [gl.R32F, gl.RED, gl.FLOAT], gl.NEAREST) };
  const n = 1280, t = picture(n, n, [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); shade = { n, t, f };
  const buffer = (size, list, each) => { const o = { vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, size, gl.DYNAMIC_DRAW); const all = list.reduce((a, b) => a + b) * 4; let q = 0; list.forEach((k, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, all, q); if (each) gl.vertexAttribDivisor(i, 1); q += k * 4 }); gl.bindVertexArray(null); return o };
  inst = buffer(sprites.byteLength, [4, 4, 1], true); silk = buffer(strip.byteLength, [3, 3, 4], false);
  gl.enable(gl.DEPTH_TEST); mesh = {}; for (const [k, f] of Object.entries(THINGS)) { const s = new Shape(); f(s); mesh[k] = upload(s) }
}
function targets() {
  const w = cv.width, h = cv.height; if (target && target.w === w && target.h === h) return;
  if (target) { for (const q of [target.main, target.soft, target.back, target.mirror, ...target.glow]) { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t) } gl.deleteFramebuffer(target.f); for (const b of [target.c, target.d, target.md]) gl.deleteRenderbuffer(b) }
  const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), half = k => [Math.max(2, w >> k), Math.max(2, h >> k)], main = sheetOf(w, h), soft = sheetOf(...half(1)), back = sheetOf(w, h), mirror = sheetOf(...half(1)), md = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, md); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mirror.w, mirror.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, md);
  const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (const [b, kind, spot] of [[c, deep[0], gl.COLOR_ATTACHMENT0], [d, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, b) }
  target = { w, h, f, c, d, md, main, soft, back, mirror, glow: [1, 2, 3, 4, 5, 6].map(k => sheetOf(...half(k))) };
}

/* ---------- things that move ---------- */
const profile = pts => { const c = curve(pts, 8); return v => { let i = 0; while (i + 2 < c.length && c[i + 1][0] < v) i++; const [a, b] = [c[i], c[i + 1]]; return a[1] + (b[1] - a[1]) * clamp((v - a[0]) / (b[0] - a[0] || 1)) } };
const girth = profile([[0, .212], [.05, .206], [.22, .163], [.45, .118], [.63, .094], [.76, .099], [.87, .094], [.95, .06], [1, .033]]), fold = v => .15 * Math.pow(1 - v, 1.3), wave = (a, v) => .7 * Math.cos(a * 8 + Math.sin(v * 3.2) * .9) + .3 * Math.cos(a * 5 + 1 + v * 2);
const THINGS = {
  // someone in a long robe that falls in folds, holding a small light in both hands
  robe: s => { s.paint(M.CLOTH).skin((u, v) => { const a = u * Math.PI * 2, r = girth(v) * (1 + fold(v) * wave(a, v)); return [Math.cos(a) * r, v * .565 + .008, Math.sin(a) * r * .93 - .075 * Math.pow(1 - v, 2.4)] }, 88, 30, true, (u, v) => clamp(1 - fold(v) * 2.9 * (1 - wave(u * Math.PI * 2, v)) * .8, .28, 1) * (.72 + .28 * Math.min(1, v * 2.4)));
    for (const q of [-1, 1]) s.sweep(curve([[q * .062, .505, -.004], [q * .112, .452, .018], [q * .13, .378, .07], [q * .1, .326, .132], [q * .058, .318, .165]], 7), t => .03 + .03 * t * t, 14, { flat: .8 }); },
  sash: s => { s.paint(M.CLOTH).lathe(0, 0, 0, [[.1, .322], [.108, .33], [.106, .36], [.1025, .392], [.1, .4]], 36).skin((u, v) => { const x = (u - .5) * .1 * (1 + v * .7), y = .37 - v * .3; return [x, y, -.108 - .1 * v - .012 * Math.cos(u * 9)] }, 10, 10); s.ball(0, .365, -.115, .034, 14, .8) },
  trim: s => { s.paint(M.GOLD).torus([0, .3985, 0], [1, 0, 0], [0, 0, .98], .1, .0042, 40, 6).torus([0, .324, 0], [1, 0, 0], [0, 0, .98], .1035, .0042, 40, 6); s.paint(M.GOLD).sweep([[-.072, .81, -.041], [.075, .829, -.041]], () => .005, 8).ball(.08, .8295, -.041, .014, 12) },
  collar: s => { s.paint(M.PEARL).lathe(0, 0, 0, [[.056, .53], [.052, .548], [.038, .566], [.033, .572]], 24) },
  head: s => { s.paint(M.PEARL, '#f3cdb0').ball(0, .657, .012, .0815, 32, 1.1).lathe(0, 0, 0, [[.03, .54], [.027, .6]], 16); for (const q of [-1, 1]) s.ball(q * .024, .318, .18, .021, 12); s.paint(M.HAIR).ball(0, .691, -.031, .0885, 32, .96).ball(0, .65, -.045, .078, 26, 1.02).ball(0, .803, -.045, .043, 22, .88).lathe(0, .766, -.044, [[.03, 0], [.025, .012], [.028, .022]], 16) },
  // the light they carry is their note
  orb: s => { s.paint(M.LAMP).ball(0, 0, 0, .04, 22) }, hoop: s => { s.paint(M.GOLD).torus([0, 0, 0], [1, 0, 0], [0, .35, .94], .062, .0045, 36, 6) },
  mark: s => { s.paint(M.LAMP).torus([0, 0, 0], [1, 0, 0], [0, 0, 1], .072, .0085, 40, 8) },
  string: s => { s.paint(M.LAMP).lathe(0, 0, 0, [...Array(9)].map((_, i) => [.0062, i / 8]), 8) },
  plate: s => { s.paint(M.GOLD).lathe(0, 0, 0, [[.4, -.02], [.402, .012], [.392, .03], [.372, .04], [.352, .036], [.34, .03]], 56) },
  drum: s => { s.paint(M.GOLD).lathe(0, 0, 0, [[.338, -.02], [.338, .046], [.33, .054], [.31, .056], [0, .056]], 56) },
  bell: PARTS.bell,
  note: s => { s.paint(M.GOLD).ball(0, 0, 0, .09, 28, .74); s.sweep([[.077, .01, 0], [.079, .2, 0], [.08, .43, 0]], () => .0135, 10); s.sweep(curve([[.08, .43, 0], [.1, .36, 0], [.165, .3, 0], [.2, .22, 0], [.178, .13, 0]], 7), t => .032 * Math.pow(1 - t, .8) * Math.min(1, t * 9 + .4) + .003, 10, { flat: .5 }) }
};
'abce'.split('').forEach((k, i) => { THINGS['sign_' + k] = s => { s.paint(M.ICON).picture([0, .058, 0], [1, 0, 0], [0, 0, -1], .315, i + 1, 56) } });

/* ---------- a new place ---------- */
function build() {
  frame(); if (here) { free(here.world); free(here.air) } const w = G.WORLD.build(L, Ht, look, cam); here = { ...w, world: upload(w.shape), air: upload(w.air), size: w.shape.v.length / SIZE, tall: cam.tall, of: L }; delete here.shape; frame(); press = {}; rings = []; bits = []; notes = []; lastStep = {}; beats = {}; pluck = [];
  gl.bindTexture(gl.TEXTURE_2D, tex.high); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 24, 24, 0, gl.RED, gl.FLOAT, w.high);
  // where the strings run: every tune bends them its own way
  const n = G.MUSIC.tune(L.tune).notes, sum = n.reduce((a, q, i) => a + q.n * (i + 1), 0); stave = [cam.tall ? .43 : L.road && G.first ? .06 : .4, look.orb[1] < .5 ? 1.15 : .95, sum % 97 / 97 * 6.28, sum % 41 / 41 * 6.28];
  // the lamp stands behind, on the side of the cymbal, so that shadows fall toward you
  const e = cam.v, side = look.orb[1] < .5 ? -1 : 1, sun = norm([cam.r[0] * side * .62 - e[0] * .34, .82, cam.r[2] * side * .62 - e[2] * .34]), a = norm([sun[2], 0, -sun[0]]), b = [sun[1] * a[2] - sun[2] * a[1], sun[2] * a[0] - sun[0] * a[2], sun[0] * a[1] - sun[1] * a[0]], pts = []; for (const k in Ht) { const [x, z] = k.split(',').map(Number); for (const y of [Ht[k] - .4, Ht[k] + 2.1]) for (const i of [-1.5, 1]) for (const j of [-1.5, 1]) pts.push([x + i, y, z + j]) }
  const range = v => { const q = pts.map(p => dot(p, v)); return [Math.min(...q), Math.max(...q)] }, [A, B, C] = [a, b, sun].map(range), half = Math.max(A[1] - A[0], B[1] - B[0]) / 2, ca = (A[0] + A[1]) / 2, cb = (B[0] + B[1]) / 2, cz = (C[0] + C[1]) / 2, hz = (C[1] - C[0]) / 2 + 1;
  here.sun = sun; here.sunM = new Float32Array([a[0] / half, b[0] / half, -sun[0] / hz, 0, a[1] / half, b[1] / half, -sun[1] / hz, 0, a[2] / half, b[2] / half, -sun[2] / hz, 0, -ca / half, -cb / half, cz / hz, 1]);
}

/* ---------- how it lies on the screen ---------- */
// Fit the path, the door and everyone on it between the title and the controls.
function frame() {
  const b = G.WORLD.view(H > W * 1.1), pts = []; for (const k in Ht) { const [x, z] = k.split(',').map(Number), c = tile(L, x, z); for (const a of [-.5, .5]) for (const e of [-.5, .5]) pts.push([x + a, Ht[k], z + e]); pts.push([x, Ht[k] + (R.isGate(c) ? 1.88 : c === '*' ? 1.5 : 1.15), z], [x + .3, Ht[k] - .9, z + .4]) }
  if (here && here.of === L) { if (here.doorway) { const [x, z] = here.doorway.cell; for (const e of [-.72, .72]) pts.push([x + b.r[0] * e, here.doorway.mid[1], z + b.r[2] * e]); pts.push([x, here.doorway.y + 1.35, z]) } if (here.porch) pts.push([here.porch[0], Ht[R.start(L)] + 1.6, here.porch[1]], [here.porch[0] - .5, Ht[R.start(L)], here.porch[1]]) }
  if (L.free) pts.push([0, 2.3, 0]);
  const a = pts.map(p => dot(p, b.r)), c = pts.map(p => dot(p, b.u)), x0 = Math.min(...a), x1 = Math.max(...a), y0 = Math.min(...c), y1 = Math.max(...c), high = Math.max(80, H - box.top - box.bottom), left = box.left || 0, wide = W - (box.right || 0) - left, size = Math.min((wide - 26) / (x1 - x0), high / (y1 - y0), 122);
  const X = (x0 + x1) / 2, Y = (y0 + y1) / 2, mid = [0, 1, 2].map(i => b.r[i] * X + b.u[i] * Y); cam = { ...b, mid, size, x0, x1, y1, cx: left + wide / 2, cy: box.top + high / 2 };
}
function sheet() { const s = cam.size, sx = 2 * s / W, sy = 2 * s / H, { r, u, v, mid: m } = cam;
  return new Float32Array([r[0] * sx, u[0] * sy, -v[0] / 60, 0, r[1] * sx, u[1] * sy, -v[1] / 60, 0, r[2] * sx, u[2] * sy, -v[2] / 60, 0, -dot(m, r) * sx + 2 * cam.cx / W - 1, -dot(m, u) * sy + 1 - 2 * cam.cy / H, dot(m, v) / 60, 1]) }
const project = (x, y, z) => { const d = [x - cam.mid[0], y - cam.mid[1], z - cam.mid[2]]; return [cam.cx + dot(d, cam.r) * cam.size, cam.cy - dot(d, cam.u) * cam.size] };
const spot = (p, up = 0) => project(p[0], Ht[p] - (L.st && L.st[p] ? .5 : 0) + up, p[1]);
// Which key is under a point of the screen?
function pick(px, py) {
  const [a, c] = [cam.x[0], -cam.x[1]], [b, d] = [cam.z[0], -cam.z[1]], q = a * d - b * c; let best = null;
  for (const k in Ht) { const p = k.split(',').map(Number), [cx, cy] = spot(p), X = (px - cx) / cam.size, Y = (py - cy) / cam.size, o = Math.max(Math.abs(X * d - Y * b), Math.abs(Y * a - X * c)) / q; if (o < .64 && (!best || o < best.o)) best = { p, o } }
  return best && best.p;
}
// where a step in this direction goes on the screen, for swipes
const way = d => { const x = cam.x[0] * d[0] + cam.z[0] * d[1], y = -(cam.x[1] * d[0] + cam.z[1] * d[1]), l = Math.hypot(x, y); return [x / l, y / l] };
// Never more than about four million dots, however large the screen is
const sharp = () => { const d = Math.max(1.25, Math.min(2, window.devicePixelRatio || 1)), most = Math.sqrt([4.2e6, 2.2e6, 1.1e6][grade] / Math.max(1, W * H)); return Math.min(d, Math.max(.7, most)) };
function resize(b) { if (b) box = b; W = cv.clientWidth || 1; H = cv.clientHeight || 1; dpr = sharp(); const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } if (L) { frame(); if (here && here.of === L && here.tall !== cam.tall && !lost) build() } }
function level(l, quick) { L = l; from = here ? look : null; look = l.look || LOOK[G.LEVELS.indexOf(l)]; Ht = R.heights(l); face = []; sink = null; glory = 0; born = calm ? clock - 9 : clock - (quick ? 1 : 0); if (!lost) build(); return { ...look, sky: look.paper } }
// Before the next level comes out of the mist, this one goes back into it
const leave = () => { if (calm) return Promise.resolve(); sink = clock; return new Promise(r => setTimeout(r, 760)) };
// Lights that rise into the sky, some for each of you
function release(list, spread = 1) { list.forEach((c, i) => { const x = Math.random() * 2 - 1, s = .6 + Math.random() * .7; sent.push({ t: clock + i * .28 * spread + Math.random() * .2, x, y: Math.random(), s, w: Math.random() * 6, c: lamp[c % 5], near: s > 1 && (list.length < 30 || Math.abs(x) > .5) }) }); if (sent.length > 160) sent.splice(0, sent.length - 160); glory = 1 }

/* ---------- the strings behind ---------- */
// The same curve as in the shader, so that a note can sit on its string
function string(x, i) { const tall = H / Math.min(W, H), t = calm ? 0 : clock, [b, a, p, q] = stave, k = .5 + .5 * Math.sin(x * 1.15 + p * 1.7 - t * .05); return b * tall + a * (.075 * Math.sin(x * 1.35 + p + t * .06) + .04 * Math.sin(x * 2.9 + q - t * .083)) + (x - .8) * a * .06 + (i - 2) * (.007 + .034 * k * k) }
const far = (x, y) => { const m = Math.min(W, H); return around((x * m - cam.cx) / cam.size, (cam.cy - H + y * m) / cam.size, 14) };
// A note sounds: it appears on its string, and the string trembles. High notes sit on the upper ones.
function strike(n, g, late = 0) {
  if (calm) return; const i = clamp(Math.floor((n - 40) / 10.5), 0, 4), x = ((n * 7 + i * 5) % 23 + .5) / 23; pluck = pluck.filter(q => clock - q.t < 3 || q.t > clock); if (pluck.length < 60) pluck.push({ i, t: clock + late, a: Math.min(1, .25 + g * 1.5), x });
  notes = notes.filter(q => clock - q.t < 5); if (notes.length < 70) notes.push({ i, x: x * W / Math.min(W, H), t: clock + late, a: Math.min(1, .35 + g) });
}

/* ---------- where everybody is ---------- */
const surface = (x, z) => { const p = [Math.round(x), Math.round(z)], h = Ht[p], f = L.st && R.FALL[L.st[p]]; return h === undefined ? null : f ? h - ((x - p[0]) * f[0] + (z - p[1]) * f[1] + .5) : h };
function stand(p, q, f, late) { // between two tiles; during a performance the step lands exactly on its note
  const k = late ? clamp((f - .42) / .58) : f, e = smooth(k), x = p[0] + (q[0] - p[0]) * e, z = p[1] + (q[1] - p[1]) * e, a = surface(...p), b = surface(...q), moving = !same(p, q) && k > 0 && k < 1, jump = moving && Math.abs(a - b) > .9; const y = jump ? a + (b - a) * e * e : surface(x, z) ?? a + (b - a) * e;
  return { x, z, go: moving ? Math.sin(k * Math.PI) : 0, y: y + (moving ? Math.sin(k * Math.PI) * (jump ? .42 : .13) : 0) };
}
const along = (p, u, late) => { u = Math.max(0, u); const k = Math.floor(u); return stand(at(p, k), at(p, k + 1), u - k, late) };
function people(o) {
  if (o.road) return crowd(o); const { E, vt, late, cur } = o, T = L.T, out = [], loop = o.loop && vt > T, k = loop ? 0 : Math.floor(vt), f = vt - Math.floor(vt), first = {}, door = here.doorway;
  E.forEach((p, i) => { if (p) for (const c of [at(p, k), at(p, k + 1)]) if (tile(L, ...c) === '~') { const n = p.findIndex(q => same(q, c)); if (!(c in first) || n < first[c][0]) first[c] = [n, i] } });
  E.forEach((p, i) => { if (!p) return; const a = at(p, k), b = at(p, k + 1), on = f < .5 ? a : b, w = stand(a, b, f, late), fig = { i, ...w, on, k: 1, live: p === cur, turn: 0, trail: s => along(p, vt - s, late) };
    let d = [b[0] - a[0], b[1] - a[1]]; for (let j = k; !d[0] && !d[1] && j > 0; j--) { const u = at(p, j), v = at(p, j - 1); d = [u[0] - v[0], u[1] - v[1]] } fig.want = d[0] || d[1] ? Math.atan2(d[0], d[1]) : .3;
    if (tile(L, ...on) === '~') { if (first[on] && first[on][1] === i) { fig.y -= .5; fig.wet = true } else fig.y += .04 }
    // whoever is home goes in, and a light stays there
    const g = p.findIndex(q => tile(L, ...q) === 'G'); fig.home = 0; if (door && g >= 0) enter(fig, clamp((loop ? 0 : vt) - g - .15));
    if (loop) fig.k *= f < .5 ? 1 - f * 2 : f * 2 - 1; out.push(fig) });
  // friends on one tile make room for each other
  out.forEach(a => { const m = out.filter(b => same(a.on, b.on) && !b.home); if (m.length > 1 && !a.home && tile(L, ...a.on) !== '~') { const j = m.indexOf(a) - (m.length - 1) / 2; a.x += j * .26; a.z += Math.abs(j) * .06 } });
  return out;
}
function enter(fig, t) { fig.home = t; if (t) { const c = here.doorway.cell; fig.x += (c[0] - fig.x) * t * .8; fig.z += (c[1] - fig.z) * t * .8; fig.y += t * .22; fig.want = here.doorway.turn + Math.PI; fig.k *= Math.max(0, 1 - Math.max(0, t - .45) * 2.2) } }
// On the road home everyone follows the one before, without end
let track = null;
function crowd(o) {
  if (!track || track.of !== L) { const p = [R.start(L)], seen = { [p[0]]: 1 }; for (;;) { const q = p[p.length - 1], n = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(d => [q[0] + d[0], q[1] + d[1]]).find(c => tile(L, ...c) !== null && !seen[c]); if (!n) break; seen[n] = 1; p.push(n) } track = Object.assign(p, { of: L }) }
  const n = o.road.length, gap = 1.45, span = Math.max(n * gap, track.length + 3), out = [];
  for (let j = 0; j < n; j++) { let u = o.vt - j * gap; if (!o.once) u = ((u % span) + span) % span; if (u < 0 || u > track.length + 1.2) continue; const k = Math.min(track.length - 1, Math.floor(u)), a = track[k], b = at(track, k + 1), w = stand(a, b, k >= track.length - 1 ? 0 : Math.min(1, u - k)), d = same(a, b) ? [0, 1] : [b[0] - a[0], b[1] - a[1]], fig = { i: o.road[j] % 5, j, ...w, on: a, k: clamp(u * 1.5), live: true, turn: 0, want: Math.atan2(d[0], d[1]), home: 0, trail: s => along(track, Math.min(u, track.length - 1) - s) }; enter(fig, clamp(u - track.length + 1)); out.push(fig) }
  return out;
}

/* ---------- one picture ---------- */
// a place, turned around the vertical axis, leaning forward and rolling sideways
function mat(x, y, z, turn = 0, k = 1, roll = 0, lean = 0) { const c = Math.cos(turn) * k, s = Math.sin(turn) * k, a = Math.cos(roll), b = Math.sin(roll), l = Math.cos(lean), m = Math.sin(lean); return new Float32Array([c * a + s * m * b, l * b * k, -s * a + c * m * b, 0, -c * b + s * m * a, l * a * k, s * b + c * m * a, 0, s * l, -m * k, c * l, 0, x, y, z, 1]) }
const move = (m, x, y, z) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
const ID = mat(0, 0, 0), glow = (x, y, z, size, c, a, kind = 0) => { if (count < 900 && a > .003) sprites.set([x, y, z, size, c[0], c[1], c[2], a, kind], count++ * 9) };
const around = (a, b, d) => [0, 1, 2].map(j => cam.mid[j] + cam.r[j] * a + cam.u[j] * b - cam.v[j] * d);
// The colours of a level as amounts of light, so that one can turn into another
const known = new Map(), tones = l => {
  if (!known.has(l)) { const p = l.paper.map(lin), hill = l.hill.map(lin), body = l.body.map(lin), orb = lin(l.orb[0]), d = clamp((1 - l.night) / .7), dd = d * d, up = mix(p[2].map((v, i) => v * 1.3 + [.055, .065, .09][i]), [.5, .5, .52], dd), low = mix(p[1].map((v, i) => v * .5 + body[1][i] * .05 + .008), [.3, .24, .17], dd);
    known.set(l, { paper: p.flat(), top: lin(l.top), body: body.flat(), hill: hill.flat(), line: lin(l.line), orbC: orb, orb: l.orb.slice(1), night: [l.night], sun: orb.map(v => v * (1.45 - 1.2 * d + .8 * dd)), amb: [up, low].flat(), sky: [mix(p[0].map(v => v * 1.5 + .012), [.62, .6, .56], dd), mix(p[2].map((v, i) => v * 1.5 + hill[0][i] * .12 + .025), [.86, .72, .5], dd), mix(p[0].map(v => v * .4 + .002), [.2, .11, .05], dd)].flat() }) }
  return known.get(l) };
const blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : Object.fromEntries(Object.keys(a).map(k => [k, mix(a[k], b[k], t)]));
// The cymbal keeps clear of the words and of home: below the words on a tall screen, beside them on a flat one
const orbAt = ([x, y, r]) => { const k = r * (W < H ? 1.15 : 1); if (here.doorway) { const q = project(...here.doorway.mid), m = Math.min(W, H), away = X => Math.hypot(X * W - q[0], (1 - y) * H - q[1]) - (k + .08) * m; if (away(x) < here.doorway.r * 1.7 * cam.size && away(1 - x) > away(x)) x = 1 - x } return W < H ? [x, Math.min(y, 1 - (box.top + 10) / H - k * 1.5 * W / H), k] : [box.right && x < .5 ? .5 : x, y, k] };

function ring(p, c, a) { rings.unshift({ p, c, a, t: clock }); rings.length = Math.min(rings.length, 8) }
// a key is struck: a ring, light down the pipes, and a few sparks
function struck(p, c, a = 1) { const y = Ht[p] ?? 0; ring([p[0], y, p[1]], c, a); beats[p] = { t: clock, c: c.map(v => Math.sqrt(v * Math.min(1, a + .25))) }; for (let i = 0; i < 7; i++) bits.push({ t: clock + i * .03, long: 1.5 + Math.random() * .8, a: [p[0] + (Math.random() - .5) * .6, y + .05, p[1] + (Math.random() - .5) * .6], b: [p[0] + (Math.random() - .5) * 1.2, y + .6 + Math.random() * 1.1, p[1] + (Math.random() - .5) * .8], c: mix(c, GOLD, .5), r: Math.random() - .5, s: .035 + Math.random() * .035, soft: 1 }); if (bits.length > 260) bits.splice(0, bits.length - 260) }

// The ribbon of one walker: where they were over the last beats, a strip of silk that turns slowly in the air
function weave(f, y0, long, k) {
  const n = 46, pts = []; for (let i = 0; i <= n; i++) { const s = i / n * long; let x = 0, y = 0, z = 0; for (const d of [-.3, -.15, 0, .15, .3]) { const q = f.trail(Math.max(0, s + d * Math.min(1, s * 2.4))); x += q.x / 5; y += q.y / 5; z += q.z / 5 } const e = i / n, own = Math.max(0, 1 - s * 3), t = calm ? 0 : clock, sway = Math.sin(s * 2.7 - t * 1.9 + f.i * 2) * .06 * Math.min(1, s * 1.2); pts.push([x + (f.x - x) * own + sway * .6, y + y0 * (1 - .5 * smooth(e)) + sway + .02, z + (f.z - z) * own + Math.cos(s * 2.1 - t * 1.4 + f.i) * .05 * Math.min(1, s)]) }
  // points that lie on top of each other, because someone waited there, would crumple the silk
  const keep = [pts[0]]; for (const p of pts) if (Math.hypot(...p.map((v, i) => v - keep[keep.length - 1][i])) > .018) keep.push(p); const m = keep.length - 1; if (m < 3) return; let run = 0;
  const row = keep.map((p, i) => { const a = keep[Math.max(0, i - 1)], b = keep[Math.min(m, i + 1)], d = norm(b.map((v, j) => v - a[j])); run += i ? Math.hypot(...p.map((v, j) => v - keep[i - 1][j])) : 0; const flat = norm([d[2] || 1e-3, 0, -d[0] || 1e-3]), up = [d[1] * flat[2], d[2] * flat[0] - d[0] * flat[2], -d[1] * flat[0]], turn = .45 + Math.sin(run * 1.7 - (calm ? 0 : clock * .8) + f.i * 1.3) * .6, c = Math.cos(turn), s = Math.sin(turn), w = .074 * Math.min(1, .25 + i / m * 5) * Math.pow(1 - i / m, .55), side = [0, 1, 2].map(j => (up[j] * c + flat[j] * s) * w), seen = Math.abs(dot(side, cam.u) * dot(d, cam.r) - dot(side, cam.r) * dot(d, cam.u)) / (Math.hypot(dot(d, cam.r), dot(d, cam.u)) || 1) * cam.size * dpr; return { p, side, n: [0, 1, 2].map(j => flat[j] * c - up[j] * s), a: k * Math.pow(1 - i / m, .7) * clamp((seen - .6) / 2) } });
  for (let i = 0; i < m; i++) for (const [j, e] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) { const { p, side, n: q, a } = row[j]; if (woven * 10 + 10 > strip.length) return; strip.set([p[0] + side[0] * e, p[1] + side[1] * e, p[2] + side[2] * e, q[0], q[1], q[2], e, a, f.i, 0], woven++ * 10) }
}

function draw(o) {
  if (lost || !L || !here) return; clock = o.t; pace(o.dt); targets(); const age = Math.max(0, clock - born), gone = sink === null ? 0 : clamp((clock - sink) / .72), ease = calm ? 1 : clamp(age / 1.5), show = clamp(age - .5) * (1 - gone), still = calm ? 0 : clock, E = o.E || [], vt = o.vt, whole = E.filter(Boolean), now = Math.floor(vt + (o.late ? .02 : .4)), w = cv.width, h = cv.height, V = sheet(), quick = calm ? 1 : Math.min(1, o.dt * 12);
  const gild = (o.gild || 0) * 2, c0 = blend(blend(blend(from ? tones(from) : tones(look), tones(look), smooth(ease)), tones(LOOK[9]), clamp(gild)), tones(LOOK[11]), clamp(gild - 1)), night = c0.night[0], orb = o.gild ? mix(tones(look).orb, tones(LOOK[11]).orb, o.gild) : c0.orb, who = people(o), unit = cam.size * dpr, big = cam.tall ? 1.3 : 1.18, yaw = cam.yaw; glory = Math.max(0, glory - o.dt * .42); count = woven = 0;

  /* everybody, and what they do to the place */
  const lights = new Float32Array(32), hues = new Float32Array(24); let n = 0; const shineOn = (x, y, z, c, a) => { if (n < 8 && a > 0) { lights.set([x, y, z, a], n * 4); hues.set(c, n * 3); n++ } };
  who.forEach(f => { const id = f.j ?? f.i; let d = f.want - (face[id] ?? f.want); d = Math.atan2(Math.sin(d), Math.cos(d)); face[id] = (face[id] ?? f.want) + d * (calm || o.dt > .2 ? 1 : Math.min(1, o.dt * 11)); f.turn = face[id];
    const shake = o.shake && f.live && !f.j ? Math.sin(o.shake * 18) * o.shake * .06 : 0, size = f.k * (f.live ? 1.03 : .98) * big; f.size = size; f.floor = (surface(f.x, f.z) ?? f.y) - (f.wet ? .2 : 0); f.m = mat(f.x + shake, f.y, f.z - shake, f.turn, size, calm ? 0 : Math.sin(clock * 1.7 + f.i) * .012, f.go * .16); const bob = calm ? 0 : Math.sin(clock * 1.9 + f.i * 1.7) * .006; f.at = move(f.m, 0, .352 + bob, .192); f.om = mat(...f.at, clock * .7 + f.i, size);
    f.b = (f.live ? 1 : .7) * (calm ? 1 : 1 + .04 * Math.sin(clock * 7 + f.i * 4)) * f.k * show; shineOn(f.at[0] + Math.sin(f.turn) * .12, f.at[1] + .1, f.at[2] + Math.cos(f.turn) * .12, lamp[f.i], f.b * (.045 + .125 * night)); f.own = f.b > 0 && n <= 8 ? n - 1 : -1; glow(...f.at, .42 * f.k * big, lamp[f.i], .42 * (.25 + .75 * night) * f.b) });
  const door = here.doorway, homes = who.filter(f => f.home > .4).length; if (door && show > 0) { const [x, y, z] = door.mid; if (n > 7) n = 7; shineOn(x + cam.v[0] * .45, y - .1, z + cam.v[2] * .45, [1, .62, .26], (.3 + .05 * homes) * show * (.25 + .75 * night)); glow(x, y, z, 1.7 * door.r / .5, [1, .55, .2], (.26 + .05 * homes) * show * (.2 + .8 * night)) }
  if (glory > .98 && door && !o.road && !calm) { ring(door.mid, [1, .7, .35], 2.2); glory = .97 }
  // every step is a sound
  if (!o.road) E.forEach((p, i) => { if (!p) return; const t = Math.min(now, p.length - 1), k = o.lap ? now + 1000 * o.lap : now; if (t > 0 && now < p.length && lastStep[i] !== k && lastStep[i] !== undefined && !same(p[t], p[t - 1]) && lastStep[i] < k && !calm) struck(p[t], lamp[i]); lastStep[i] = k }); else who.forEach(f => { const k = f.on + ''; if (lastStep[f.j] !== undefined && lastStep[f.j] !== k && !calm) struck(f.on, lamp[f.i], .4); lastStep[f.j] = k });
  const rip = new Float32Array(32), ripC = new Float32Array(24); rings.forEach((r, j) => { const a = clock - r.t; if (a > 4) return; const [x, y] = project(...r.p); rip.set([x * dpr, h - y * dpr, (.12 + a * 2.7 - a * a * .16) * unit, r.a * Math.exp(-a * 1.15) * Math.min(1, a * 12)], j * 4); ripC.set(mix(r.c, GOLD, .3), j * 3) });
  // the light each walked key keeps, gone again when time runs back
  trailPx.fill(0); beatPx.fill(0); const cell = c => ((c[1] + 2) * 16 + c[0] + 2) * 4, mark = (c, i, since) => { const j = cell(c), a = .62 + .38 * Math.exp(-since * .9), had = trailPx[j + 3] / 255, m = had ? .6 : 1; for (let q = 0; q < 3; q++) trailPx[j + q] = trailPx[j + q] * (1 - m) + Math.sqrt(lamp[i][q]) * 255 * m; trailPx[j + 3] = Math.max(had, a * clamp(since * 1.8 + .1)) * 255 };
  if (o.road) { const last = Math.max(-1, ...who.map(f => track.findIndex(c => same(c, f.on)))); track.forEach((c, k) => { const f = who.find(f => same(f.on, c)); if (f || k < last || !o.once) mark(c, f ? f.i : k % 5, f ? .7 : 3) }) } else E.forEach((p, i) => { if (p) for (let t = 0; t <= Math.min(vt, p.length - 1); t++) if (!t || !same(p[t], p[t - 1])) mark(p[t], i, vt - t) });
  for (const k in beats) { const q = beats[k], a = clock - q.t; if (a > 2.9) { delete beats[k]; continue } const c = k.split(',').map(Number), j = cell(c); for (let i = 0; i < 3; i++) beatPx[j + i] = q.c[i] * 255; beatPx[j + 3] = (1 - a / 3) * 255; const m = here.mouths[k]; if (m && a > .3) glow(m[0], m[1] - .55, m[2], .8, q.c.map(v => v * v), .55 * Math.exp(-Math.pow((a - .8) * 1.9, 2)) * (.25 + .75 * night) * show, 3) }

  /* what is where */
  const list = [], put = (k, m, tint = WHITE, g = 0, { buzz = 0, late = 1, floor = -99, own = -1 } = {}) => list.push([k === 'world' ? here.world : mesh[k], m, tint, g, buzz, late, floor, own]); put('world', ID, WHITE, 0, { late: 0 });
  const hum = rings.length ? Math.exp(-(clock - rings[0].t) * 1.6) : 0;
  for (const k in here.gates) { const g = here.gates[k], is = !o.road && R.opened(L, E, g.c, Math.max(0, Math.round(vt)), { pad: true }), was = g.open; g.open += ((is ? 1 : 0) - g.open) * quick * .7; const near = E.some(p => p && p === o.cur && Math.abs(p[p.length - 1][0] - g.x) + Math.abs(p[p.length - 1][1] - g.z) === 1), buzz = calm ? 0 : .12 * hum + (near ? (o.shake || 0) * 1.5 : 0) + Math.abs(g.open - was) * 14;
    // seven strings: taut across the way, or drawn aside like a curtain
    for (let q = 0; q < 7; q++) { const s = q - 3, x0 = s * .108, x1 = (s < 0 ? -1 : s > 0 ? 1 : q % 2 ? 1 : -1) * (.4 - Math.abs(3 - Math.abs(s)) * .014), x = x0 + (x1 - x0) * smooth(g.open), m = mat(g.x + Math.cos(g.turn) * x, g.y, g.z - Math.sin(g.turn) * x, g.turn), t = g.neck(x) - .015, c = sign[g.ks.length > 1 ? g.ks[s < 0 || (!s && Math.sin(clock * 3) < 0) ? 0 : 1] : g.ks[0]]; m[4] *= t; m[5] *= t; m[6] *= t; put('string', m, mix(c, WHITE, .16 * night), (mix([.75], [2.3], night)[0] + 1.3 * hum) * (1 - g.open * .72), { buzz, floor: g.y }) }
    if (g.open > .05) g.ks.forEach((q, i) => { const u = g.ks.length > 1 ? (i - .5) * .5 : 0; glow(g.x + cam.r[0] * u, g.y + 1.64, g.z + cam.r[2] * u, .75, sign[q], .7 * g.open * (.3 + .7 * night)) }) }
  for (const k in Ht) { const [x, z] = k.split(',').map(Number), c = tile(L, x, z), y = Ht[k];
    if (c && 'abc'.includes(c)) { const on = who.some(f => same(f.on, [x, z])), was = press[k] || 0; press[k] = was + ((on ? 1 : 0) - was) * quick; const q = press[k], down = .034 * q; put('plate', mat(x, y, z), WHITE, 0, { floor: y }); put('drum', mat(x, y - down, z), WHITE); put('sign_' + c, mat(x, y - down, z, yaw), WHITE, .7 * q * (.4 + .6 * night)); if (q > .05) glow(x, y + .1, z, .95, sign[c], .5 * q * (.3 + .7 * night));
      if (was < .3 && q >= .3 && !calm) for (const j in here.gates) { const g = here.gates[j]; if (g.ks.includes(c)) for (let i = 0; i < 26; i++) bits.push({ t: clock + i * .022, long: .7, a: [x, y + .1, z], b: [g.x, g.y + 1.6, g.z], c: mix(sign[c], WHITE, .2), r: (Math.random() - .5) * .5, s: .085 }) } }    // a thread of light runs from the drum to its harps
    if (c === '*') { const hit = E.some(p => p && now > 0 && now < p.length && same(p[now], [x, z]) && !same(p[now - 1], [x, z])); press[k] = Math.max(hit ? 1 : 0, (press[k] || 0) - o.dt * .8); if (hit && lastStep['b' + k] !== now) { if (!calm) ring([x, y + 1, z], GOLD, 1.5) } lastStep['b' + k] = hit ? now : -1; put('bell', mat(x, y + 1.205, z - .3, 0, 1.2, calm ? 0 : Math.sin(clock * 11) * .36 * press[k]), WHITE, .7 * press[k], { floor: y }); if (press[k] > .03) glow(x, y + 1, z - .3, 1.2, GOLD, .7 * press[k]) }
    if (c === 'n' && !R.golden(L, whole, now)) { put('note', mat(x - .04, y + .3 + (calm ? 0 : Math.sin(clock * 2.2) * .045), z, yaw + (calm ? 0 : Math.sin(clock * .9) * .5), 1.05, -.1), WHITE, .1, { floor: y }); glow(x, y + .4, z, .7, GOLD, .22 * (.3 + .7 * night)) } }
  const folk = who.filter(f => f.k > .03); folk.forEach(f => { const on = { late: .75, floor: f.floor, own: f.own }, soft = (f.live ? .1 : .04) * night; put('robe', f.m, cloak[f.i], soft, on); put('sash', f.m, mix(cloak[f.i], WHITE, .62), 0, on); put('collar', f.m, [.95, .9, .84], 0, on); put('trim', f.m, WHITE, 0, on); put('head', f.m, WHITE, 0, on); put('orb', f.om, mix(lamp[f.i], WHITE, .22), (1.7 + 1.5 * night) * f.k, on); put('hoop', f.om, WHITE, .12, on); if (f.live && o.mark) put('mark', mat(f.x, f.y + .985 * f.size + (calm ? 0 : Math.sin(clock * 2.4) * .018), f.z, 0, f.size), mix(lamp[f.i], WHITE, .35), 1.1 + 1.3 * night, { late: .75 });
    if (show > .2) weave(f, .47 * f.size, o.road ? 2.7 : 4.6, f.k * (o.road ? .85 : f.live ? .95 : .7) * show) });

  /* shadows */
  const fill = { mirror: false }, share = (s, V) => { gl.useProgram(s.p); gl.uniformMatrix4fv(s.uView, false, V); gl.uniform1f(s.uTime, still); gl.uniform1f(s.uAge, calm ? 99 : age) }, one = (s, [m, a, t, e, buzz, late, floor, own]) => { gl.uniformMatrix4fv(s.uModel, false, a); gl.uniform1f(s.uLate, late); gl.uniform1f(s.uFloor, floor); gl.uniform1f(s.uBuzz, buzz); if (s.uTint) { gl.uniform3fv(s.uTint, t); gl.uniform1f(s.uGlow, e); gl.uniform1i(s.uOwn, own) } gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n) };
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, shade.f); gl.viewport(0, 0, shade.n, shade.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); share(P.dark, here.sunM); gl.uniform1i(P.dark.uFlip, 0); list.forEach(q => one(P.dark, q)); gl.disable(gl.POLYGON_OFFSET_FILL);

  /* the air behind */
  const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) }, pl = new Float32Array(15); for (let i = 0; i < 5; i++) { const q = pluck.filter(q => q.i === i && q.t <= clock).pop(); if (q) pl.set([q.x * w / Math.min(w, h), clock - q.t, q.a], i * 3) }
  const ringing = s => { gl.uniform4fv(s.uRing, rip); gl.uniform3fv(s.uRingC, ripC); gl.uniform1f(s.uUnit, unit) }, place = orbAt(orb), tall = h / Math.min(w, h); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
  const a = P.air; gl.bindFramebuffer(gl.FRAMEBUFFER, target.soft.f); gl.viewport(0, 0, target.soft.w, target.soft.h); gl.useProgram(a.p); gl.uniform3fv(a.uPaper, c0.paper); gl.uniform3fv(a.uHill, c0.hill); gl.uniform3fv(a.uOrbC, c0.orbC); gl.uniform3fv(a.uOrb, place); gl.uniform2f(a.uSize, w, h); gl.uniform1f(a.uTime, still); gl.uniform1f(a.uNight, night); gl.uniform1f(a.uGlory, glory); gl.uniform3fv(a.uPluck, pl); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const b = P.back; gl.bindFramebuffer(gl.FRAMEBUFFER, target.back.f); gl.viewport(0, 0, w, h); gl.useProgram(b.p); bind(0, target.soft.t); gl.uniform1i(b.uSoft, 0); ringing(b); gl.uniform3fv(b.uLine, c0.line); gl.uniform3fv(b.uOrbC, c0.orbC); gl.uniform3fv(b.uOrb, place); gl.uniform2f(b.uSize, w, h); gl.uniform4f(b.uQuiet, words.left / W, 1 - words.bottom / H, words.right / W, 1 - words.top / H); gl.uniform4fv(b.uStave, stave); gl.uniform1f(b.uTall, tall); gl.uniform1f(b.uTime, still); gl.uniform1f(b.uNight, night); gl.uniform1f(b.uGlory, glory); gl.uniform3fv(b.uPluck, pl); gl.drawArrays(gl.TRIANGLES, 0, 3);

  /* the instrument: first as its lacquer mirrors it, then itself */
  bind(0, tex.trail); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, trailPx); bind(2, tex.beat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, beatPx); bind(1, tex.high); bind(3, target.back.t); bind(4, tex.none); bind(5, shade.t); bind(6, target.soft.t);
  const g = P.main; share(g, V); ['uTrail', 'uHigh', 'uBeat', 'uBack', 'uMirror', 'uShade', 'uSoft'].forEach((k, i) => gl.uniform1i(g[k], i)); ringing(g); gl.uniformMatrix4fv(g.uSunM, false, here.sunM); gl.uniform3fv(g.uSun, here.sun); gl.uniform3fv(g.uSunC, c0.sun); gl.uniform3fv(g.uAmb, c0.amb); gl.uniform3fv(g.uSky, c0.sky); gl.uniform3fv(g.uTop, c0.top); gl.uniform3fv(g.uBody, c0.body); gl.uniform3fv(g.uLine, c0.line); gl.uniform3fv(g.uSign, [...sign.a, ...sign.b, ...sign.c, ...sign.e]); gl.uniform3fv(g.uEye, cam.v); gl.uniform3fv(g.uRight, cam.r); gl.uniform3fv(g.uMid, cam.mid); gl.uniform4fv(g.uLampP, lights); gl.uniform3fv(g.uLampC, hues);
  gl.uniform1f(g.uGone, gone); gl.uniform1f(g.uNight, night); gl.uniform1f(g.uGlory, glory); gl.uniform1f(g.uHome, homes); gl.uniform1f(g.uAlpha, 1); gl.uniform2f(g.uFade, (box.bottom - 46) * dpr, (box.bottom + 26) * dpr);
  gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, target.mirror.f); gl.viewport(0, 0, target.mirror.w, target.mirror.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1i(g.uFlip, 1); gl.uniform2f(g.uSize, target.mirror.w, target.mirror.h); list.forEach(q => { if (q[0] === here.world || q[6] > -50) one(g, q) });
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); const z = P.up; gl.useProgram(z.p); gl.uniform1i(z.uT, 3); gl.uniform2f(z.uStep, 0, 0); gl.uniform1f(z.uK, 1); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
  gl.useProgram(g.p); bind(4, target.mirror.t); gl.uniform1i(g.uFlip, 0); gl.uniform2f(g.uSize, w, h); list.forEach(q => one(g, q)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); one(g, [here.air, ID, WHITE, 0, 0, 0, -99, -1]);

  /* silk and small lights */
  if (woven) { const s = P.silk; gl.useProgram(s.p); gl.uniformMatrix4fv(s.uView, false, V); gl.uniform3fv(s.uC, lamp.flat()); gl.uniform3fv(s.uEye, cam.v); gl.uniform3fv(s.uSun, here.sun); gl.uniform3fv(s.uSunC, c0.sun); gl.uniform3fv(s.uAmb, c0.amb); gl.uniform1f(s.uNight, night); gl.bindVertexArray(silk.vao); gl.bindBuffer(gl.ARRAY_BUFFER, silk.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, strip, 0, woven * 10); gl.drawArrays(gl.TRIANGLES, 0, woven) }
  if (door) { const [x, y, z] = door.mid, inn = who.filter(f => f.home > .4); inn.slice(0, 12).forEach((f, j, all) => { const t = -Math.PI / 2 + (j - (all.length - 1) / 2) * .5, r = door.r * .72, u = Math.cos(t) * r, v = Math.sin(t) * r; glow(x + Math.cos(yaw) * u + cam.v[0] * .1, y + v, z - Math.sin(yaw) * u + cam.v[2] * .1, .2, lamp[f.i], 2.2 * Math.min(1, (f.home - .4) * 2), 2) }) }
  bits = bits.filter(q => clock < q.t + q.long + .1); bits.forEach(q => { const k = clamp((clock - q.t) / q.long), e = q.soft ? 1 - Math.pow(1 - k, 2) : smooth(k), up = q.soft ? 0 : Math.sin(k * Math.PI) * 1.1; if (clock > q.t) glow(q.a[0] + (q.b[0] - q.a[0]) * e + q.r * .22 * Math.sin(k * 4), q.a[1] + (q.b[1] - q.a[1]) * e + up, q.a[2] + (q.b[2] - q.a[2]) * e, q.s, q.c, 1.6 * (q.soft ? 1 - k : Math.sin(k * Math.PI)), 2) });
  if (!calm) { const m = Math.min(W, H); notes.forEach(q => { const t = clock - q.t; if (t < 0 || t > 4.6) return; const x = q.x + t * .02, y = string(x, q.i); glow(...far(x, y), .021 * m / cam.size * (1 + .5 * Math.exp(-t * 6)), c0.line, 1.5 * q.a * Math.min(1, t * 14) * Math.pow(1 - t / 4.6, 1.5) * (.35 + .65 * night), 4) }) }
  sent = sent.filter(q => clock < q.t + 17); sent.forEach(q => { const t = clock - q.t; if (t < 0) return; const half = W / cam.size / 2, p = around(q.x * Math.min(half * .92, 7) + Math.sin(t * .6 + q.w) * .25, (cam.cy + box.bottom - H) / cam.size - .2 + q.y * 1.8 + t * .62 * (.8 + q.s * .3), q.near ? -9 : 8), a = Math.min(1, t) * Math.min(1, (17 - t) / 3), f = 1 + .08 * Math.sin(clock * 5 + q.w); glow(...p, .42 * q.s, mix(q.c, GOLD, .25), 1.1 * a * f * (.4 + .6 * night), 1) });
  const s = P.glow; gl.useProgram(s.p); gl.uniformMatrix4fv(s.uView, false, V); gl.uniform2f(s.uPt, 2 * cam.size / W, 2 * cam.size / H); gl.uniform1f(s.uNight, night); gl.bindVertexArray(inst.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sprites, 0, count * 9); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);

  /* the glow around everything bright, and out to the screen */
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.main.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); const { down, up, last } = P, chain = target.glow; let src = target.main; gl.activeTexture(gl.TEXTURE0);
  gl.useProgram(down.p); gl.uniform1i(down.uT, 0); chain.forEach((q, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(down.uStep, 1 / src.w, 1 / src.h); gl.uniform1i(down.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = q });
  gl.useProgram(up.p); gl.uniform1i(up.uT, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = chain.length - 1; i > 0; i--) { const a = chain[i], q = chain[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(up.uStep, 1 / a.w, 1 / a.h); gl.uniform1f(up.uK, .8); gl.drawArrays(gl.TRIANGLES, 0, 3) } gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(last.p); bind(0, target.main.t); bind(1, chain[0].t); gl.uniform1i(last.uT, 0); gl.uniform1i(last.uB, 1); gl.uniform1f(last.uBloom, .02 + .3 * night); gl.uniform1f(last.uEdge, .06 + .4 * clamp(night)); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// If the pictures come too slowly, paint fewer dots.
function pace(dt) { if (document.hidden || dt <= 0 || clock - born < 2.5) { slow = 0; return } slow = Math.max(0, slow + (dt > .027 ? 1 : dt < .021 ? -1 : 0)); if (slow > 45 && grade < 2) { grade++; slow = 0; resize() } }
G.SCENE = { init, words: r => { words = r }, level, leave, release, resize, draw, project, spot, pick, way, strike, LAMP, SIGN, ROAD, grade: () => grade, height: p => Ht[p], look: () => look, size: () => here && here.size };
})(window);
