// The view: isometric architecture at night, lit by the lanterns of everyone you were.
(function (G) {
const { Shape, M, hex } = G.SHAPES, R = G.RULES, { same, at, tile } = R;

// Each level is a little later than the one before, from dusk through the night to a golden morning.
// sky: top, middle, bottom. face: colour of surfaces that look up, left and right. night: how much the lanterns matter.
const LOOK = [
  { sky: ['#241c4a', '#5b3a7a', '#e07f7f'], face: ['#c99fb8', '#7f5c9c', '#4d3c7a'], roof: '#ff9a7d', night: .8, stars: .35, orb: ['#ffd9b8', .2, .7, .05] },
  { sky: ['#0f1b45', '#27407f', '#6f8fc4'], face: ['#9db4dd', '#5570ad', '#30457f'], roof: '#ff9a7c', night: .95, stars: .6, orb: ['#e9f0ff', .82, .8, .045] },
  { sky: ['#072a3a', '#11566a', '#4fa39c'], face: ['#8fd0c6', '#3f8a90', '#205a6a'], roof: '#ffa08a', night: .95, stars: .5, orb: ['#e4fff6', .16, .82, .035] },
  { sky: ['#1c1038', '#4a2560', '#a24f7d'], face: ['#c58fb5', '#7d4a86', '#4a2b62'], roof: '#ff8a70', night: 1, stars: .7, orb: ['#ffe2ea', .85, .72, .05] },
  { sky: ['#160f36', '#3a2a72', '#8a5fae'], face: ['#b3a0dc', '#6c5aa8', '#41357c'], roof: '#ff9f88', night: 1, stars: .85, orb: ['#f0e8ff', .2, .8, .04] },
  { sky: ['#060a22', '#101c48', '#2c4480'], face: ['#8296cc', '#40549a', '#232f68'], roof: '#ff8c9c', night: 1.15, stars: 1, orb: ['#f4f7ff', .8, .82, .06] },
  { sky: ['#0d1438', '#2a3a7a', '#8f7fc0'], face: ['#a3abe0', '#5f66ae', '#383f82'], roof: '#ff9a94', night: 1, stars: .8, orb: ['#f1edff', .14, .74, .045] },
  { sky: ['#1d2352', '#5a5296', '#d48fae'], face: ['#cdb4dc', '#8573b4', '#574c90'], roof: '#ff9a92', night: .85, stars: .45, orb: ['#ffeef2', .84, .8, .035] },
  { sky: ['#3a3470', '#a0638f', '#f2a58f'], face: ['#f0c6c0', '#b57a9c', '#7a5288'], roof: '#e8707c', night: .65, stars: .2, orb: ['#fff1dc', .2, .6, .05] },
  { sky: ['#5a4a8a', '#d07a8a', '#fbc08f'], face: ['#fbdcc8', '#d48f95', '#9a6690'], roof: '#5aa3b0', night: .5, stars: .08, orb: ['#fff0d0', .8, .55, .06] },
  { sky: ['#7a86c0', '#f0aa98', '#ffdca8'], face: ['#fff0dc', '#e9ab97', '#b98298'], roof: '#5fa6b0', night: .38, stars: 0, orb: ['#fff6dc', .22, .5, .07], ink: '#33264f', glass: 'rgba(66,46,92,.8)' },
  { sky: ['#8fc4dc', '#fbdcb0', '#fff2cc'], face: ['#fffaf0', '#f3c9a0', '#d99a86'], roof: '#f08068', night: .3, stars: 0, orb: ['#fffdf0', .78, .62, .1], ink: '#3d2a4a', glass: 'rgba(78,54,92,.8)' },
  { sky: ['#0b1236', '#1f3f74', '#4fae9f'], face: ['#a9c4e8', '#4a6eae', '#2a3f80'], roof: '#ffa08a', night: 1, stars: 1, orb: ['#e8fff6', .84, .66, .045] }];
const LAMP = ['#ffc061', '#ff8fb8', '#6fe6f2', '#b79dff', '#c4f277'], CLOAK = ['#e08f2e', '#dc5a8e', '#2aa3bd', '#8064d8', '#7fb23c'];
const SIGN = { a: '#f0603f', b: '#3f7cf0', c: '#2fae74', e: '#f0b93a' };
const lamp = LAMP.map(hex), cloak = CLOAK.map(hex), sign = Object.fromEntries(Object.entries(SIGN).map(([k, v]) => [k, hex(v)]));
const DEEP = 9, STEPS = 5;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* ---------- shaders ---------- */
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in float m;
uniform mat4 uView, uModel; out vec3 vW, vN, vC; out float vS; flat out int vM;
void main(){ vec4 w = uModel * vec4(p, 1.); vW = w.xyz; vN = mat3(uModel) * n; vC = c; vM = int(m + .5); gl_Position = uView * w; vS = gl_Position.y * .5 + .5; }`;
const SKY = `uniform vec3 uSky[3]; vec3 sky(float y){ y = clamp(y, 0., 1.); return y < .45 ? mix(uSky[2], uSky[1], smoothstep(0., .45, y)) : mix(uSky[1], uSky[0], smoothstep(.45, 1., y)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;
const FS = `#version 300 es
precision highp float; precision highp int; in vec3 vW, vN, vC; in float vS; flat in int vM; out vec4 o; ${SKY}
uniform vec3 uFace[3], uTint; uniform vec4 uLampP[8]; uniform vec3 uLampC[8]; uniform sampler2D uTrail; uniform float uTime, uGlow, uFade, uAlpha, uFloor; uniform int uFlat;
void main(){
  if (uFlat == 1) { o = vec4(uTint, uAlpha); return; }
  vec3 n = normalize(vN), alb = vC * uTint, q = n * n; vec3 bg = sky(vS);
  // the colour of a surface depends only on where it looks: up, left or right
  vec3 amb = uFace[0] * q.y * (n.y > 0. ? 1. : .35) + uFace[2] * q.x * (n.x > 0. ? 1. : .8) + uFace[1] * q.z * (n.z > 0. ? 1. : .8);
  // roofs, cloaks and signs keep their own colour in any light
  float tint = max(alb.r, max(alb.g, alb.b)) - min(alb.r, min(alb.g, alb.b)); amb = mix(amb, vec3(dot(amb, vec3(.35, .45, .2)) * 1.32), clamp(tint * 1.5, 0., .85));
  vec3 lit = vec3(0.);
  for (int i = 0; i < 8; i++) { if (uLampP[i].w <= 0.) continue; vec3 d = uLampP[i].xyz - vW; float r = length(d), a = 1. / (1. + r * r * 1.7); a *= smoothstep(4.2, 1., r); lit += uLampC[i] * uLampP[i].w * a * (.3 + .7 * max(dot(n, d / max(r, .001)), 0.)); }
  lit = lit / (1. + .55 * max(lit.r, max(lit.g, lit.b))); vec3 col = alb * (amb * (1. - .25 * min(1., max(lit.r, lit.g))) + lit * .78);
  if (vM == 1) { // walked tiles keep a little of the light of whoever passed
    vec2 g = floor(vW.xz + .5), l = vW.xz - g; vec4 t = texelFetch(uTrail, ivec2(g) + 2, 0); float e = max(abs(l.x), abs(l.y));
    float line = smoothstep(.385, .4, e) * smoothstep(.435, .42, e); col += line * uFace[0] * .1; col *= 1. - .1 * smoothstep(.485, .5, e);
    col = mix(col, t.rgb, t.a * (.2 + .2 * smoothstep(.62, 0., length(l)) + line * .6));
  } else if (vM == 2) col = alb;
  else if (vM == 3) { // water, still on top and falling at the side
    float w = n.y > .5 ? sin(vW.x * 9. + uTime * 1.3 + sin(vW.z * 7. + uTime)) * .5 + .5 : hash(vec2(floor((vW.x + vW.z * (n.x > .5 ? 1. : 0.)) * 22.), floor(vW.y * 2.2 + uTime * 3.2 + hash(vec2(floor(vW.x * 22.), 3.)) * 9.)));
    vec3 base = mix(vec3(.22, .62, .78), uFace[0], .35); col = base * (.62 + .22 * w) + lit * .4; if (n.y > .5) col += smoothstep(.86, 1., w) * .16; }
  else if (vM == 4) col = mix(col, bg, .74);
  col += alb * uGlow;
  float fog = smoothstep(uFloor + .2, uFloor - 4.6, vW.y); if (vM != 4) col = mix(col, bg, fog * fog * (3. - 2. * fog));
  col = mix(bg, col, uFade); col += (hash(gl_FragCoord.xy) - .5) / 255.; o = vec4(col, uAlpha);
}`;
const BVS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.,-1.), vec2(3.,-1.), vec2(-1.,3.)); out vec2 u; void main(){ u = P[gl_VertexID] * .5 + .5; gl_Position = vec4(P[gl_VertexID], 0., 1.); }`;
const BFS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; ${SKY}
uniform vec2 uSize; uniform float uStars, uTime, uDrift; uniform vec3 uOrbC; uniform vec3 uOrb;
void main(){ vec3 c = sky(u.y); vec2 px = u * uSize / min(uSize.x, uSize.y);
  vec2 d = px - uOrb.xy * uSize / min(uSize.x, uSize.y); float r = length(d); c += uOrbC * .34 * exp(-r * 5.5); c = mix(c, uOrbC, smoothstep(uOrb.z + .0022, uOrb.z - .0022, r) * .92);
  if (uStars > 0.) { vec2 g = px * 26. + vec2(uDrift, 0.), i = floor(g); float h = hash(i); if (h > .8) { vec2 s = vec2(hash(i + 3.1), hash(i + 7.7)) * .8 + .1; float b = smoothstep(.07 + .05 * h, 0., length(fract(g) - s)); c += b * uStars * smoothstep(.25, .85, u.y) * (.55 + .45 * sin(uTime * (.6 + h) + h * 90.)) * smoothstep(uOrb.z, uOrb.z + .05, r); } }
  // long thin clouds, very slow
  for (int i = 0; i < 4; i++) { float f = float(i), y = .2 + f * .17, x = u.x * 1.6 + uTime * (.004 + .002 * f) + f * 1.7; float w = sin(x * 3.1) * sin(x * 1.3 + 2.) * .5 + .5; c = mix(c, mix(uSky[2], vec3(1.), .25), .13 * smoothstep(.45, .95, w) * smoothstep(.022, 0., abs(u.y - y - .012 * sin(x * 5.)))); }
  c += (hash(gl_FragCoord.xy) - .5) / 255.; o = vec4(c, 1.); }`;
const GVS = `#version 300 es
const vec2 P[4] = vec2[4](vec2(-1.,-1.), vec2(1.,-1.), vec2(-1.,1.), vec2(1.,1.)); uniform mat4 uView; uniform vec4 uAt; uniform vec2 uPx; out vec2 u; void main(){ u = P[gl_VertexID]; vec4 c = uView * vec4(uAt.xyz, 1.); gl_Position = c + vec4(u * uAt.w * uPx, -.02, 0.); }`;
const GFS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform vec4 uCol; void main(){ float r = length(u); float a = pow(max(0., 1. - r), 2.4); o = vec4(uCol.rgb * a * uCol.a, 0.); }`;

/* ---------- plumbing ---------- */
let cv, gl, prog, back, glow, U, UB, UG, mesh = {}, trail, W = 0, H = 0, dpr = 1, lost = false;
let L, Ht = {}, world = null, doorway = null, porch = null, look = LOOK[0], from = null, born = -9, clock = 0, box = { top: 120, bottom: 200 }, calm = false, cam = null, gates = {}, press = {}, face = [];
const trailPx = new Uint8Array(16 * 16 * 4);
function program(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
  gl.linkProgram(p); return p }
const names = (p, l) => Object.fromEntries(l.split(' ').map(n => [n, gl.getUniformLocation(p, n)]));
function upload(s) { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o) }); return { vao, b, n: s.v.length / 10 } }
const free = m => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.b) } };
function init(canvas, still) {
  cv = canvas; calm = still; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }); if (!gl) return false;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true }); cv.addEventListener('webglcontextrestored', () => { lost = false; world = null; setup(); if (L) build() });
  setup(); return true;
}
function setup() {
  prog = program(VS, FS); back = program(BVS, BFS); glow = program(GVS, GFS);
  U = names(prog, 'uView uModel uTint uTrail uTime uGlow uFade uAlpha uFloor uFlat uSky uFace uLampP uLampC'); UB = names(back, 'uSky uSize uStars uTime uOrbC uOrb uDrift'); UG = names(glow, 'uView uAt uPx uCol');
  trail = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, trail); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.enable(gl.DEPTH_TEST); mesh = {}; for (const [k, f] of Object.entries(THINGS)) { const s = new Shape(); f(s); mesh[k] = upload(s) }
}

/* ---------- things that move ---------- */
const THINGS = {
  body: s => { s.paint([1, 1, 1]).lathe(0, 0, 0, [[0, .015], [.205, .015], [.2, .05], [.168, .17], [.122, .32], [.088, .43], [.07, .47]], 22); s.lathe(0, 0, -.012, [[.07, .45], [.112, .5], [.128, .565], [.114, .635], [.074, .705], [.03, .765], [0, .8]], 20) },
  face: s => { s.paint('#fff0dd').ball(0, .565, .052, .088, 14); s.paint('#2a1c3a').ball(-.032, .572, .135, .0125, 6, 1.5).ball(.032, .572, .135, .0125, 6, 1.5) },
  pole: s => { s.paint('#3a2b4a').box(.13, .4, .1, .262, .42, .12).box(.242, .33, .1, .262, .42, .12) },
  lantern: s => { s.paint([1, 1, 1], M.LIGHT).box(.2, .2, .058, .304, .318, .162); s.paint('#3a2b4a').box(.186, .316, .044, .318, .336, .176).box(.186, .186, .044, .318, .204, .176) },
  mark: s => { const p = [[0, 1.13, 0], [.055, 1.04, 0], [0, 1.04, .055], [-.055, 1.04, 0], [0, 1.04, -.055], [0, .95, 0]]; s.paint([1, 1, 1], M.LIGHT); for (let i = 1; i <= 4; i++) { const j = i % 4 + 1; s.tri(p[0], p[i], p[j], [0, 1, 0]); s.tri(p[5], p[j], p[i], [0, 1, 0]) } },
  plate: s => s.paint([1, 1, 1]).lathe(0, 0, 0, [[.33, 0], [.33, .05], [.3, .075], [0, .075]], 36),
  bars: s => { s.paint([1, 1, 1]); for (let i = 0; i < 4; i++) s.box(-.255 + i * .17 - .028, 0, -.028, -.255 + i * .17 + .028, .7 + (i === 1 || i === 2 ? .07 : 0), .028); s.box(-.32, .16, -.035, .32, .22, .035).box(-.32, .52, -.035, .32, .58, .035) },
  half: s => { s.paint([1, 1, 1]); for (let i = 0; i < 2; i++) s.box(.085 + i * .17 - .028, 0, -.028, .085 + i * .17 + .028, .7 + (i ? 0 : .07), .028); s.box(0, .16, -.035, .32, .22, .035).box(0, .52, -.035, .32, .58, .035) },
  bell: s => { s.paint('#f6c04a').lathe(0, 0, 0, [[0, .0], [.03, 0], [.07, -.03], [.092, -.12], [.13, -.2], [.135, -.215], [.1, -.215], [0, -.12]], 20).ball(0, -.225, 0, .032, 10) },
  note: s => { s.paint('#ffd35a').place(0, 0, 0, 0, s => { s.ball(-.05, 0, 0, .085, 14, .78); s.box(.012, 0, -.016, .042, .33, .016); s.box(.042, .25, -.016, .15, .33, .016).box(.12, .17, -.016, .15, .25, .016) }) },
  disc: s => { s.paint([0, 0, 0]); s.lathe(0, 0, 0, [[.21, 0], [0, .001]], 24) }
};
for (const k of 'abce') THINGS['sign_' + k] = s => s.paint([1, 1, 1], M.LIGHT).sign(k, 0, .15);

/* ---------- architecture ---------- */
function hills(seed) { let a = seed * 9301 + 49297; return () => (a = (a * 16807 + 11) % 2147483647) / 2147483647 }
// Would something this tall on cell c hide a tile of the path from the viewer?
const hides = (c, top) => Object.keys(Ht).some(k => { const [x, z] = k.split(',').map(Number), dx = c[0] - x, dz = c[1] - z, lo = Math.max(0, Math.max(dx, dz) - .92), hi = Math.min(dx, dz) + .92; return hi > lo && Ht[k] + lo < top });
function openTo(l, p, f) { const x = tile(l, p[0] + 1, p[1]) !== null && tile(l, p[0] - 1, p[1]) !== null, z = tile(l, p[0], p[1] + 1) !== null && tile(l, p[0], p[1] - 1) !== null; return x && !z ? 'x' : z && !x ? 'z' : f }

// A tower under a tile: trims, a wider foot further down, and small windows on the sides you can see.
function tower(s, x, z, y, rnd, sides, half = .47) {
  const low = y - DEEP, foot = y - 1.7 - rnd() * 1.4; s.paint([1, 1, 1]).box(x - half, foot, z - half, x + half, y, z + half); s.box(x - .5, low, z - .5, x + .5, foot, z + .5);
  s.paint([.9, .88, .92]).box(x - .5, foot - .07, z - .5, x + .5, foot + .07, z + .5);
  sides.forEach(turn => { const w = rnd(), at = y - .95 - rnd() * .5; s.place(x, 0, z, turn, s => {
    const lit = w > .62; s.paint(lit ? '#ffd48a' : [.42, .38, .5], lit ? M.LIGHT : M.STONE);
    if (w > .3) { s.pane(0, at, half + .004, .17, .36); if (w > .8) s.pane(0, at - 1.7, .504, .17, .36) } else { s.pane(-.15, at, half + .004, .12, .3); s.pane(.15, at, half + .004, .12, .3) } }) });
}
function spireTower(s, x, z, y, tall, rnd, roof, far) {
  const m = far ? M.FAR : M.STONE, r = .24 + rnd() * .12, kind = rnd(), top = y + tall; s.paint([1, 1, 1], m).box(x - r, y - (far ? 40 : DEEP), z - r, x + r, top, z + r); s.paint([.88, .86, .9], m).box(x - r - .05, top - .1, z - r - .05, x + r + .05, top, z + r + .05);
  if (!far) for (const turn of [0, Math.PI / 2]) s.place(x, 0, z, turn, s => { s.paint(rnd() > .45 ? '#ffd48a' : [.42, .38, .5], rnd() > .45 ? M.LIGHT : M.STONE).pane(0, top - .62, r + .004, .15, .34) });
  s.paint(roof, m); if (kind < .4) { s.lathe(x, top, z, [[r * .95, 0], [r * 1.02, .06], [r * .92, .2], [r * .62, .36], [r * .2, .46], [0, .5]], 20); s.box(x - .012, top + .48, z - .012, x + .012, top + .72, z + .012) }
  else if (kind < .8) s.spire(x, top, z, r + .04, .5 + rnd() * .5); else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.paint([1, 1, 1], m).box(x + a * r - .07, top, z + b * r - .07, x + a * r + .07, top + .16, z + b * r + .07);
}
function house(s, d, roof) {
  const [x, z] = d.cell, y = d.y, big = !hides([x, z], y + 1.5), k = big ? 1 : .74; d.k = k;
  s.place(x, y, z, d.turn, s => {
    const w = .42 * k, h = .78 * k; s.paint([1, .97, .94]).box(-w, 0, -w, w, h, w - .02); s.paint([.9, .87, .9]).box(-w - .03, h - .05, -w - .03, w + .03, h, w + .01); s.box(-w - .04, 0, -w - .04, w + .04, .06, w + .02);
    s.paint(roof).spire(0, h, -.01, w + .09, .62 * k); s.paint([.95, .92, .92]).box(w * .35, h + .1, -w * .6, w * .35 + .12 * k, h + .5 * k, -w * .6 + .12 * k);
    s.paint([.84, .8, .86]).pane(0, .06, w - .014, .36 * k, .62 * k); s.paint('#ffe09a', M.LIGHT).pane(0, .06, w - .008, .28 * k, .56 * k);
    for (const q of [-1, 1]) s.place(0, 0, 0, q * Math.PI / 2, s => s.paint('#ffd48a', M.LIGHT).pane(0, .3 * k, w + .004, .16 * k, .28 * k)) });
}
function build() {
  const s = new Shape(), rnd = hills(G.LEVELS.indexOf(L) + 3), roof = hex(look.roof), st = L.st || {}, floor = Math.min(...Object.values(Ht)); free(world); doorway = porch = null; gates = {}; press = {};
  const cells = []; L.m.forEach((r, z) => [...r].forEach((c, x) => c !== ' ' && cells.push([x, z, c])));
  const G0 = cells.find(c => c[2] === 'G'), S0 = cells.find(c => c[2] === 'S'), empty = (x, z) => tile(L, x, z) === null;
  if (G0) { const [x, z] = G0; doorway = { tile: [x, z], y: Ht[[x, z]], ...(empty(x, z - 1) ? { cell: [x, z - 1], turn: 0 } : { cell: [x - 1, z], turn: Math.PI / 2 }) } }
  const taken = new Set(cells.map(c => c[0] + ',' + c[1])); if (doorway) taken.add(doorway.cell + '');
  for (const [x, z, c] of cells) {
    const y = Ht[[x, z]], stair = st[[x, z]], sides = []; if (empty(x + 1, z) || Ht[[x + 1, z]] < y - .5) sides.push(Math.PI / 2); if (empty(x, z + 1) || Ht[[x, z + 1]] < y - .5) sides.push(0);
    const run = openTo(L, [x, z], ''), top = L.free ? (d => [0, 1, 2].map(i => .82 + .18 * Math.cos(d * .42 + i * 2.1)))(G.MUSIC.rise(L, [x, z])) : [1, 1, 1];
    if (stair) { const dx = R.FALL[stair]; for (let i = 0; i < STEPS; i++) { const a = -.5 + i / STEPS, b = a + 1 / STEPS, h = y - i / STEPS - .5 / STEPS; s.paint([1, 1, 1]); dx[0] ? s.box(x + a, y - 1.6, z - .5, x + b, h, z + .5, M.PATH) : s.box(x - .5, y - 1.6, z + a, x + .5, h, z + b, M.PATH) } tower(s, x, z, y - 1.2, rnd, sides); continue }
    if (c === '~') { // a channel between two low walls, spilling over the edge
      const along = openTo(L, [x, z], 'x') === 'x'; s.place(x, 0, z, along ? 0 : Math.PI / 2, s => { s.paint([1, 1, 1]).box(-.5, y - .75, -.5, .5, y - .5, .5); s.box(-.5, y - .75, -.5, .5, y, -.4).box(-.5, y - .75, .4, -.3, y, .5).box(.3, y - .75, .4, .5, y, .5); s.paint([1, 1, 1], M.WATER).box(-.5, y - .5, -.4, .5, y - .16, .41); s.box(-.3, y - DEEP, .4, .3, y - .16, .53) });
      s.paint([1, 1, 1]).box(x - .47, y - DEEP, z - .47, x + .47, y - .75, z + .47); continue }
    s.paint(top).box(x - .5, y - .2, z - .5, x + .5, y, z + .5, M.PATH); s.paint([.88, .86, .92]).box(x - .485, y - .27, z - .485, x + .485, y - .2, z + .485);
    const plain = c === '.' || c === 'n' || c === 'v';
    if (plain && run && !L.free) { // a bridge: tall arches you can see the sky through
      const deep = y - 2.6 - rnd() * .3; s.place(x, 0, z, run === 'x' ? 0 : Math.PI / 2, s => { s.paint([1, 1, 1]).arch(y - DEEP, y - .27, .5, .8, .37, y - .95); s.paint([.93, .9, .95]).arch(deep, deep + .62, .5, .7, .37, deep + .1) });
    } else tower(s, x, z, y - .27, rnd, sides);
    if (c === 'v' || c === '>') s.paint([.55, .5, .68]).place(x, y + .004, z, c === 'v' ? 0 : Math.PI / 2, s => { for (const o of [-.16, .1]) { s.quad([-.2, 0, o - .08], [0, 0, o + .1], [0, 0, o + .19], [-.2, 0, o + .01], [0, 1, 0]); s.quad([.2, 0, o - .08], [.2, 0, o + .01], [0, 0, o + .19], [0, 0, o + .1], [0, 1, 0]) } });
    if (c === 'S') s.paint([.72, .68, .8]).lathe(x, y + .003, z, [[.33, 0], [.29, .001]], 36);
    if (R.isGate(c)) { const ks = c === 'D' ? ['a', 'b'] : [c.toLowerCase()], axis = openTo(L, [x, z], 'x'), turn = axis === 'x' ? Math.PI / 2 : 0; gates[[x, z]] = { x, z, y, c, ks, turn, open: 0 };
      s.place(x, y, z, turn, s => { s.paint([1, 1, 1]).arch(0, 1.2, .48, .2, .35, .72, 16); s.paint([.9, .87, .93]).box(-.52, 1.2, -.14, .52, 1.28, .14); s.box(-.5, 0, -.13, -.34, .07, .13).box(.34, 0, -.13, .5, .07, .13);
        ks.forEach((k, i) => { const w = ks.length > 1 ? .52 : 1.04; s.paint(sign[k]).box(-.52 + i * w, 1.28, -.14, -.52 + (i + 1) * w, 1.4, .14) }) }) }
    if (c === '*') s.place(x, y, z, openTo(L, [x, z], tile(L, x + 1, z) !== null || tile(L, x - 1, z) !== null ? 'x' : 'z') === 'x' ? Math.PI / 2 : 0, s => { s.paint([1, 1, 1]).box(-.44, 0, -.05, -.35, 1.3, .05).box(.35, 0, -.05, .44, 1.3, .05); s.paint(sign.e).box(-.5, 1.3, -.07, .5, 1.38, .07) });
  }
  if (doorway) { house(s, doorway, roof); tower(s, ...doorway.cell, doorway.y, rnd, [0, Math.PI / 2], .5) }
  // the dark door behind the first tile, where each new you comes from
  const gate = S0 && [[S0[0], S0[1] - 1, 0], [S0[0] - 1, S0[1], Math.PI / 2]].find(q => !taken.has(q[0] + ',' + q[1]) && !hides(q, Ht[[S0[0], S0[1]]] + 1.9)); if (gate) porch = gate; frame();
  if (gate) { const [x, z, turn] = gate, y = Ht[[S0[0], S0[1]]]; taken.add(x + ',' + z); s.place(x, y, z, turn, s => { s.paint([1, 1, 1]).box(-.44, 0, -.44, .44, 1.25, .44); s.paint([.9, .87, .93]).box(-.49, 1.25, -.49, .49, 1.35, .49); s.paint(roof).lathe(0, 1.35, 0, [[.4, 0], [.42, .08], [.37, .26], [.24, .42], [.08, .52], [0, .54]], 24).box(-.014, 1.85, -.014, .014, 2.1, .014); s.paint([.8, .77, .86]).pane(0, 0, .444, .5, .86); s.paint([.2, .17, .3]).pane(0, 0, .448, .4, .78) }); tower(s, x, z, y, rnd, [0, Math.PI / 2], .47) }
  // more of the palace, wherever it does not stand in the way
  const spots = []; for (let x = -2; x <= 10; x++) for (let z = -2; z <= 9; z++) if (!taken.has(x + ',' + z)) { const n = cells.filter(c => Math.abs(c[0] - x) + Math.abs(c[1] - z) === 1); if (n.length) spots.push([x, z, Math.max(...n.map(c => Ht[[c[0], c[1]]]))]) }
  let left = L.free ? 0 : 4; while (left && spots.length) { const [x, z, y] = spots.splice(rnd() * spots.length | 0, 1)[0], tall = .7 + rnd() * 2.3; if (doorway && Math.abs(x - doorway.cell[0]) + Math.abs(z - doorway.cell[1]) < 2) continue;
    if (!hides([x, z], y + tall + 1) && dot([x, y + tall + .9, z], cam.u) < cam.high) { spireTower(s, x, z, y, tall, rnd, roof); left-- } else if (rnd() > .55 && !hides([x, z], y - .5)) { spireTower(s, x, z, y - 2.2, .8 + rnd() * .5, rnd, roof); left-- } }
  // other monuments, far off
  const c = cam; for (const [a, b, n] of [[-9.6, -2.6, 3], [9.8, -1.4, 3], [-7.4, -1.4, 2], [7.6, -.4, 2], [-13.4, -.2, 3], [13.8, -2.8, 3], [-17.5, -1.8, 3], [17.8, -.8, 3]]) for (let i = 0; i < n; i++) { const p = [0, 1, 2].map(j => c.mid[j] + c.r[j] * (a + (i - 1) * .75 + rnd() * .2) + c.u[j] * (b + rnd() * 1.4 - i * .3) - c.v[j] * 26); spireTower(s, p[0], p[2], p[1], .5, rnd, roof, true) }
  world = upload(s); world.floor = floor;
}

/* ---------- the camera ---------- */
function basis(yaw) { const e = Math.asin(1 / Math.sqrt(3)), c = Math.cos(e), v = [Math.sin(yaw) * c, Math.sin(e), Math.cos(yaw) * c], r = [Math.cos(yaw), 0, -Math.sin(yaw)]; return { v, r, u: [v[1] * r[2] - v[2] * r[1], v[2] * r[0] - v[0] * r[2], v[0] * r[1] - v[1] * r[0]] } }
// Fit the path, the door and everyone on it between the title and the controls.
function frame() {
  const b = basis(Math.PI / 4), pts = []; for (const k in Ht) { const [x, z] = k.split(',').map(Number); for (const a of [-.5, .5]) for (const c of [-.5, .5]) pts.push([x + a, Ht[k], z + c]); pts.push([x, Ht[k] + (tile(L, x, z) === '*' || R.isGate(tile(L, x, z)) ? 1.45 : .95), z]) }
  if (doorway) { const [x, z] = doorway.cell; pts.push([x - .52, doorway.y, z + .52], [x + .52, doorway.y + .8, z - .52], [x, doorway.y + 1.45, z]) }
  if (porch) pts.push([porch[0], Ht[R.start(L)] + 2, porch[1]]);
  const a = pts.map(p => dot(p, b.r)), c = pts.map(p => dot(p, b.u)), x0 = Math.min(...a), x1 = Math.max(...a), y0 = Math.min(...c) - .35, y1 = Math.max(...c), high = Math.max(80, H - box.top - box.bottom), wide = W - (box.right || 0), size = Math.min((wide - 20) / (x1 - x0), high / (y1 - y0), 100);
  const mid = [0, 1, 2].map(j => b.r[j] * (x0 + x1) / 2 + b.u[j] * (y0 + y1) / 2); cam = { ...b, mid, size, high: y1 + .15, cx: wide / 2, cy: box.top + high / 2 };
}
function view(yaw, lift) { const b = basis(yaw), s = cam.size, sx = 2 * s / W, sy = 2 * s / H, ox = 2 * cam.cx / W - 1, oy = 1 - 2 * cam.cy / H, m = [cam.mid[0], cam.mid[1] - lift, cam.mid[2]];
  return new Float32Array([b.r[0] * sx, b.u[0] * sy, -b.v[0] / 60, 0, b.r[1] * sx, b.u[1] * sy, -b.v[1] / 60, 0, b.r[2] * sx, b.u[2] * sy, -b.v[2] / 60, 0, -dot(m, b.r) * sx + ox, -dot(m, b.u) * sy + oy, dot(m, b.v) / 60, 1]) }
const project = (x, y, z) => { const d = [x - cam.mid[0], y - cam.mid[1], z - cam.mid[2]]; return [cam.cx + dot(d, cam.r) * cam.size, cam.cy - dot(d, cam.u) * cam.size] };
const spot = (p, up = 0) => project(p[0], Ht[p] - (L.st && L.st[p] ? .5 : 0) + up, p[1]);
// Which tile is under a point of the screen?
function pick(px, py) {
  let best = null; for (const k in Ht) { const p = k.split(',').map(Number), [cx, cy] = spot(p), dx = (px - cx) / cam.size / Math.SQRT1_2, dy = (py - cy) / cam.size / Math.SQRT1_2 * Math.sqrt(3), a = (dx + dy) / 2, b = (dy - dx) / 2, o = Math.max(Math.abs(a), Math.abs(b)); if (o < .62 && (!best || o < best.o)) best = { p, o } }
  return best && best.p;
}
function resize(b) { if (b) box = b; dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth || 1; H = cv.clientHeight || 1; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } if (L) frame() }
function level(l, quick) { L = l; const i = G.LEVELS.indexOf(l); from = world ? look : null; look = LOOK[i]; Ht = R.heights(l); face = []; born = calm || quick ? clock - (quick && !calm ? 1.1 : 9) : clock; if (!lost) build(); return look }

/* ---------- where everybody is ---------- */
const surface = (x, z) => { const p = [Math.round(x), Math.round(z)], h = Ht[p], f = L.st && R.FALL[L.st[p]]; return h === undefined ? null : f ? h - ((x - p[0]) * f[0] + (z - p[1]) * f[1] + .5) : h };
function stand(p, q, f, late) { // between two tiles; during a performance the step lands exactly on its note
  const k = late ? Math.max(0, Math.min(1, (f - .42) / .58)) : f, e = k * k * (3 - 2 * k), x = p[0] + (q[0] - p[0]) * e, z = p[1] + (q[1] - p[1]) * e, a = surface(...p), b = surface(...q), moving = !same(p, q) && k > 0 && k < 1, jump = moving && Math.abs(a - b) > .9; const y = jump ? a + (b - a) * e * e : surface(x, z) ?? a + (b - a) * e;
  return { x, z, y: y + (moving ? Math.sin(k * Math.PI) * (jump ? .42 : .1) : 0) };
}
function people(o) {
  const { E, vt, late, cur } = o, T = L.T, out = [], loop = o.loop && vt > T, k = loop ? 0 : Math.floor(vt), f = vt - Math.floor(vt), first = {};
  E.forEach((p, i) => { if (p) for (const c of [at(p, k), at(p, k + 1)]) if (tile(L, ...c) === '~') { const n = p.findIndex(q => same(q, c)); if (!(c in first) || n < first[c][0]) first[c] = [n, i] } });
  E.forEach((p, i) => { if (!p) return; const a = at(p, k), b = at(p, k + 1), here = f < .5 ? a : b, w = stand(a, b, f, late), fig = { i, ...w, here, k: 1, live: p === cur, turn: 0 };
    let d = [b[0] - a[0], b[1] - a[1]]; for (let j = k; !d[0] && !d[1] && j > 0; j--) { const u = at(p, j), v = at(p, j - 1); d = [u[0] - v[0], u[1] - v[1]] } fig.want = d[0] || d[1] ? Math.atan2(d[0], d[1]) : Math.PI / 4;
    if (tile(L, ...here) === '~') { if (first[here] && first[here][1] === i) { fig.y -= .5; fig.wet = true } else fig.y += .04 }
    // whoever is home goes in, and a window lights up
    const g = p.findIndex(q => tile(L, ...q) === 'G'); fig.home = 0; if (doorway && g >= 0) { const t = Math.max(0, Math.min(1, (loop ? 0 : vt) - g - .15)); fig.home = t; if (t) { const c = doorway.cell; fig.x += (c[0] - fig.x) * t * .72; fig.z += (c[1] - fig.z) * t * .72; fig.want = doorway.turn + Math.PI; fig.k = Math.max(0, 1 - Math.max(0, t - .45) * 2.2) } }
    if (loop) fig.k *= f < .5 ? 1 - f * 2 : f * 2 - 1; out.push(fig) });
  // friends on one tile make room for each other
  out.forEach(a => { const m = out.filter(b => same(a.here, b.here) && !b.home); if (m.length > 1 && !a.home && tile(L, ...a.here) !== '~') { const j = m.indexOf(a) - (m.length - 1) / 2; a.x += j * .19; a.z -= j * .19 } });
  return out;
}

/* ---------- one picture ---------- */
const mat = (x, y, z, turn = 0, k = 1, tip = 0) => { const c = Math.cos(turn) * k, s = Math.sin(turn) * k, a = Math.cos(tip), b = Math.sin(tip); return new Float32Array([c * a, b * k, -s * a, 0, -c * b, a * k, s * b, 0, s, 0, c, 0, x, y, z, 1]) };
const ID = mat(0, 0, 0), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function draw(o) {
  if (lost || !L) return; clock = o.t; const age = Math.max(0, clock - born), ease = calm ? 1 : 1 - Math.pow(1 - Math.min(1, age / 1.5), 4), still = calm ? 0 : clock, E = o.E, vt = o.vt, whole = E.filter(Boolean), now = Math.floor(vt + (o.late ? .02 : .4));
  const V = view(Math.PI / 4 - (1 - ease) * 1.25, (1 - ease) * -2.2), hexs = a => a.map(hex), sky = hexs(look.sky), skies = (from && ease < 1 ? hexs(from.sky).map((c, i) => mix(c, sky[i], ease)) : sky).flat(), who = people(o);
  gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
  gl.useProgram(back); gl.uniform3fv(UB.uSky, skies); gl.uniform2f(UB.uSize, cv.width, cv.height); gl.uniform1f(UB.uStars, look.stars); gl.uniform1f(UB.uTime, still); gl.uniform1f(UB.uDrift, still * .01); gl.uniform3fv(UB.uOrbC, hex(look.orb[0])); gl.uniform3f(UB.uOrb, look.orb[1], look.orb[2], look.orb[3]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  // the light each walked tile keeps: brightest just after the step, and gone again when time runs back
  trailPx.fill(0); E.forEach((p, i) => { if (p) for (let t = 0; t <= Math.min(vt, p.length - 1); t++) { if (t && same(p[t], p[t - 1])) continue; const x = p[t][0] + 2, z = p[t][1] + 2, j = (z * 16 + x) * 4, a = .5 + .5 * Math.exp(-(vt - t) * 1.1), had = trailPx[j + 3] / 255, m = had ? .6 : 1; for (let c = 0; c < 3; c++) trailPx[j + c] = trailPx[j + c] * (1 - m) + lamp[i][c] * 255 * m; trailPx[j + 3] = Math.max(had, a * Math.min(1, vt - t + .4)) * 255 } });
  gl.bindTexture(gl.TEXTURE_2D, trail); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, trailPx);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.useProgram(prog); gl.uniformMatrix4fv(U.uView, false, V); gl.uniform3fv(U.uSky, skies); gl.uniform3fv(U.uFace, look.face.flatMap(hex)); gl.uniform1f(U.uTime, still); gl.uniform1f(U.uFade, Math.min(1, ease * 1.15)); gl.uniform1f(U.uFloor, world.floor - .6); gl.uniform1i(U.uTrail, 0); gl.uniform1f(U.uAlpha, 1); gl.uniform1i(U.uFlat, 0);
  const P = new Float32Array(32), C = new Float32Array(24), shine = look.night, halo = []; let n = 0; const light = (x, y, z, c, w, size, a) => { if (n < 8 && w > 0) { P.set([x, y, z, w], n * 4); C.set(c, n * 3); n++ } if (size) halo.push([x, y, z, size, c, a]) };
  who.forEach(f => { let d = f.want - (face[f.i] ?? f.want); d = Math.atan2(Math.sin(d), Math.cos(d)); face[f.i] = (face[f.i] ?? f.want) + d * (calm || o.dt > .2 ? 1 : Math.min(1, o.dt * 14)); f.turn = face[f.i]; const c = Math.cos(f.turn), s = Math.sin(f.turn); f.lx = f.x + (.243 * c + .11 * s) * f.k; f.lz = f.z + (.11 * c - .243 * s) * f.k; f.ly = f.y + .25 * f.k; const flick = calm ? 1 : 1 + .04 * Math.sin(clock * 9 + f.i * 4) + .03 * Math.sin(clock * 23 + f.i); f.b = (f.live ? 1.12 : .78) * flick * f.k; light(f.lx, f.ly + .1, f.lz, lamp[f.i], f.b * shine, .95 * f.k, (.27 + .14 * shine) * f.b) });
  if (doorway) { const [dx, dz] = doorway.tile, c = doorway.cell; light(c[0] + (dx - c[0]) * .62, doorway.y + .4, c[1] + (dz - c[1]) * .62, [1, .82, .5], .85 * shine, 1.15, .3 * shine) }
  gl.uniform4fv(U.uLampP, P); gl.uniform3fv(U.uLampC, C);
  const put = (k, m, tint = [1, 1, 1], g = 0) => { const q = k === 'world' ? world : mesh[k]; gl.uniformMatrix4fv(U.uModel, false, m); gl.uniform3fv(U.uTint, tint); gl.uniform1f(U.uGlow, g); gl.bindVertexArray(q.vao); gl.drawArrays(gl.TRIANGLES, 0, q.n) };
  put('world', ID); const quick = calm ? 1 : Math.min(1, o.dt * 12), glowing = .16 + .1 * shine;
  for (const k in gates) { const g = gates[k], is = R.opened(L, E, g.c, Math.max(0, Math.round(vt)), { pad: true }); g.open += ((is ? 1 : 0) - g.open) * quick; const y = g.y - g.open * .95;
    if (g.open < .985) if (g.ks.length > 1) { put('half', mat(g.x, y, g.z, g.turn + Math.PI), sign[g.ks[0]], glowing); put('half', mat(g.x, y, g.z, g.turn), sign[g.ks[1]], glowing) } else put('bars', mat(g.x, y, g.z, g.turn), sign[g.ks[0]], glowing) }
  for (const k in Ht) { const [x, z] = k.split(',').map(Number), c = tile(L, x, z), y = Ht[k];
    if (c && 'abc'.includes(c)) { const on = who.some(f => same(f.here, [x, z])); press[k] = (press[k] || 0) + ((on ? 1 : 0) - (press[k] || 0)) * quick; put('plate', mat(x, y - press[k] * .055, z), sign[c], glowing + .3 * press[k]); put('sign_' + c, mat(x, y + .079 - press[k] * .055, z, Math.PI / 4)); if (press[k] > .05) halo.push([x, y + .1, z, .9, sign[c], .4 * press[k]]) }
    if (c === '*') { const hit = E.some(p => p && now > 0 && now < p.length && same(p[now], [x, z]) && !same(p[now - 1], [x, z])); press[k] = Math.max(hit ? 1 : 0, (press[k] || 0) - o.dt * .8); const along = tile(L, x + 1, z) !== null || tile(L, x - 1, z) !== null; put('bell', mat(x, y + 1.31, z, along ? Math.PI / 2 : 0, 1.15, calm ? 0 : Math.sin(clock * 11) * .5 * press[k]), [1, 1, 1], .15 + .4 * press[k]); if (press[k] > .03) halo.push([x, y + 1.1, z, 1.5, [1, .85, .45], .6 * press[k]]) }
    if (c === 'n' && !R.golden(L, whole, now)) { put('note', mat(x, y + .3 + (calm ? 0 : Math.sin(clock * 2.2) * .05), z, calm ? Math.PI / 4 : Math.PI / 4 + Math.sin(clock * .9) * .7, .95), [1, 1, 1], .3); halo.push([x, y + .4, z, .85, [1, .8, .35], .4]) } }
  // the signs lie on top of the gates, turned toward the viewer
  for (const k in gates) { const g = gates[k]; g.ks.forEach((q, i) => { const d = g.ks.length > 1 ? (i - .5) * .5 : 0; g.at = g.at || []; g.at[i] = [g.x + Math.cos(g.turn) * d, g.y + 1.41, g.z - Math.sin(g.turn) * d]; put('sign_' + q, mat(...g.at[i], Math.PI / 4, .82), [1, 1, 1]) }) }
  const shake = o.shake ? Math.sin(o.shake * 18) * o.shake * .06 : 0, parts = f => { const a = mat(f.x + (f.live ? shake : 0), f.y, f.z - (f.live ? shake : 0), f.turn, f.k * (f.live ? 1.04 : 1)); return [['body', a, cloak[f.i]], ['face', a], ['pole', a], ['lantern', a, mix(lamp[f.i], [1, 1, 1], .35)]] };
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1i(U.uFlat, 1);
  who.forEach(f => { if (f.k > .05 && !f.wet) { const y = surface(f.x, f.z); gl.uniform1f(U.uAlpha, .26); if (y !== null && !f.home) put('disc', mat(f.x, y + .006, f.z, 0, f.k), [.05, .03, .14]) } });
  // anyone behind a wall or a gate still shows through it
  gl.depthFunc(gl.GREATER); gl.uniform1f(U.uAlpha, .42); who.forEach(f => { if (f.k > .05 && !f.home && !f.wet) put('body', parts(f)[0][1], lamp[f.i]) });
  gl.uniform1i(U.uFlat, 0); gl.uniform1f(U.uAlpha, 1); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
  who.forEach(f => { if (f.k > .03) for (const [k, m, c] of parts(f)) put(k, m, c, k === 'body' ? .05 + .12 * shine * (f.live ? 1 : .5) : 0); if (f.live && o.mark) put('mark', mat(f.x, f.y + (calm ? 0 : Math.sin(clock * 3) * .025), f.z, clock * 1.4), mix(lamp[f.i], [1, 1, 1], .4)) });
  if (doorway) { const c = doorway.cell, t = doorway.turn, k = doorway.k, inn = who.filter(f => f.home > .4); inn.forEach((f, j) => { const a = (j - (inn.length - 1) / 2) * .17 * k, w = .42 * k + .02, x = c[0] + Math.cos(t) * a + Math.sin(t) * w, z = c[1] - Math.sin(t) * a + Math.cos(t) * w; halo.push([x, doorway.y + .7 * k, z, .3, lamp[f.i], 1.3 * Math.min(1, (f.home - .4) * 2)]) }) }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.useProgram(glow); gl.uniformMatrix4fv(UG.uView, false, V); gl.uniform2f(UG.uPx, 2 * cam.size / W, 2 * cam.size / H); gl.bindVertexArray(null);
  halo.forEach(([x, y, z, s, c, a]) => { gl.uniform4f(UG.uAt, x, y, z, s); gl.uniform4f(UG.uCol, c[0], c[1], c[2], a * ease); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }); gl.depthMask(true); gl.disable(gl.BLEND);
}
G.SCENE = { init, level, resize, draw, project, spot, pick, LOOK, LAMP, SIGN, height: p => Ht[p] };
})(window);
