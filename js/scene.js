// The view: isometric palaces at night, lit by the lanterns of everyone you were.
// One frame: shadows of the moon, then sky, mirror image in the sea, palace and people, then the glow around every light.
(function (G) {
const { Shape, M, hex, SIZE } = G.SHAPES, { LOOK, ROAD, SIGN } = G.WORLD, R = G.RULES, { same, at, tile } = R;
const LAMP = ['#ffc061', '#ff8fb8', '#6fe6f2', '#b79dff', '#c4f277'], CLOAK = ['#e2912c', '#dd5a8f', '#22a2bf', '#8062dc', '#7cb43a'];
const lamp = LAMP.map(hex), cloak = CLOAK.map(hex), sign = Object.fromEntries(Object.entries(SIGN).map(([k, v]) => [k, hex(v)]));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------- shaders ---------- */
const NOISE = `float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }`;
const SKY = `uniform vec3 uSky[3]; vec3 sky(float y){ y = clamp(y, 0., 1.); return y < .45 ? mix(uSky[2], uSky[1], smoothstep(0., .45, y)) : mix(uSky[1], uSky[0], smoothstep(.45, 1., y)); }
${NOISE}`;
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in float m; layout(location=4) in float wait;
uniform mat4 uView, uModel; uniform float uTime, uAge, uSea, uMirror; out vec3 vW, vN, vC; out float vS, vK; flat out int vM;
void main(){ vec4 w = uModel * vec4(p, 1.); vN = mat3(uModel) * n; vM = int(m + .5);
  if (vM == 5) { float a = m - 5.; w.xyz += normalize(vN) * sin(uTime * 3.1 - a * 17. + w.x * 2.) * a * .3; }
  vK = m - float(vM); float late = 1. - clamp((uAge - wait) / .85, 0., 1.); w.y -= late * late * late * 6.;             // the palace rises piece by piece
  vW = w.xyz; vC = c; if (uMirror > 0.) w.y = 2. * uSea - w.y; gl_Position = uView * w; vS = gl_Position.y * .5 + .5; }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
in vec3 vW, vN, vC; in float vS, vK; flat in int vM; out vec4 o; ${SKY}
uniform vec3 uFace[3], uTint, uSun, uShade; uniform vec4 uLampP[8]; uniform vec3 uLampC[8]; uniform vec4 uRip[6]; uniform vec3 uRipC[6];
uniform sampler2D uTrail, uHigh; uniform sampler2DShadow uShadow; uniform mat4 uSunView;
uniform float uTime, uGlow, uLit, uFade, uAlpha, uFloor, uSea, uMirror, uTexel; uniform int uFlat;
float high(vec2 p){ ivec2 g = ivec2(floor(p + .5)) + 6; return g.x < 0 || g.y < 0 || g.x > 23 || g.y > 23 ? -99. : texelFetch(uHigh, g, 0).r; }
// how much of the open sky a point can see: corners and the foot of walls are darker
float open(vec3 p, vec3 n){
  if (n.y > .5) { vec2 g = floor(p.xz + .5), l = p.xz - g; float s = 0.;
    for (int i = 0; i < 9; i++) { if (i == 4) continue; vec2 d = vec2(float(i % 3 - 1), float(i / 3 - 1)); float h = high(g + d) - p.y; if (h < .12) continue; vec2 e = abs(d) * (.5 - l * d); s = max(s, min(1., h * 1.3) * exp(-length(e) * 4.6)); }
    return 1. - .44 * s; }
  if (abs(n.y) < .4) { float h = high(p.xz + n.xz * .32); return h < p.y + .03 ? 1. - .36 * exp(-(p.y - h) * 3.) : 1.; }
  return 1.; }
float moon(vec3 p, vec3 n){ vec4 s = uSunView * vec4(p + n * .035, 1.); vec3 q = s.xyz * .5 + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.;
  float a = hash(gl_FragCoord.xy) * 6.283, v = 0.; for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + .5) / 6.) * uTexel * 2.6, t = a + float(i) * 2.4; v += texture(uShadow, vec3(q.xy + r * vec2(cos(t), sin(t)), q.z - .0012)); } return v / 6.; }
// walls stop the light of a lantern
float seen(vec3 p, vec3 l){ vec3 d = (l - p) / 7.; float s = 1.; for (int i = 1; i < 7; i++) { vec3 q = p + d * float(i); s = min(s, smoothstep(.2, 0., high(q.xz) - q.y)); } return s; }
void main(){
  if (uSea > -50. && vW.y < uSea && vM != 4) discard;
  if (uMirror > 0.) { float h = vW.y - uSea; if (sin(gl_FragCoord.y * .16 + uTime * 1.4 + 2.4 * sin(gl_FragCoord.x * .013 + uTime * .6)) > .97 - h * .16) discard; }
  if (uFlat == 1) { o = vec4(uTint, uAlpha); return; }
  vec3 n = normalize(vN), alb = vC * uTint, q = n * n, bg = sky(vS); float emit = 0.;
  // the colour of a surface depends only on where it looks: up, toward the light or away from it
  vec3 amb = uFace[0] * q.y * (n.y > 0. ? 1. : .35) + uFace[2] * q.x * (n.x > 0. ? 1. : .8) + uFace[1] * q.z * (n.z > 0. ? 1. : .8);
  if (vM == 6) { amb = mix(amb, uFace[0], .22); o = vec4(mix(bg, mix(amb, bg, .2), uFade), 1.); return; }
  // roofs, trees, cloaks and signs keep their own colour in any light
  float tint = max(alb.r, max(alb.g, alb.b)) - min(alb.r, min(alb.g, alb.b)), sat = clamp(tint * 1.5, 0., .86); amb = mix(amb, vec3(dot(amb, vec3(.35, .45, .2)) * 1.34), sat);
  if (vM != 4) { float s = mix(1., moon(vW, n), smoothstep(-.02, .2, dot(n, uSun)) * uShade.z); amb *= mix(vec3(uShade.x, uShade.x * .97, uShade.y), vec3(1.), s) * open(vW, n); }
  vec3 lit = vec3(0.);
  if (vM != 4) for (int i = 0; i < 8; i++) { if (uLampP[i].w <= 0.) continue; vec3 d = uLampP[i].xyz - vW; float r = length(d); if (r > 4.2) continue; float a = 1. / (1. + r * r * 1.6) * smoothstep(4.2, 1., r) * (.26 + .74 * max(dot(n, d / max(r, .001)), 0.)); if (r > .5) a *= seen(vW + n * .05, uLampP[i].xyz); lit += uLampC[i] * uLampP[i].w * a; }
  lit = lit * uLit / (1. + .75 * max(lit.r, max(lit.g, lit.b))); vec3 col = alb * (amb * (1. - .3 * min(1., max(lit.r, lit.g))) + lit * .74); emit = .05 * max(lit.r, lit.g);
  if (vM == 1) { // walked tiles keep a little of the light of whoever passed
    vec2 g = floor(vW.xz + .5), l = vW.xz - g; vec4 t = texelFetch(uTrail, ivec2(g) + 2, 0); float e = max(abs(l.x), abs(l.y)), w = fwidth(e);
    float line = smoothstep(.385 - w, .385 + w, e) * smoothstep(.43 + w, .43 - w, e); float knot = smoothstep(.06 + w, .06 - w, abs(l.x) + abs(l.y)); col += (line * .09 + knot * .07) * uFace[0]; col *= 1. - .12 * smoothstep(.485 - w, .5, e);
    col = mix(col, t.rgb, t.a * (.16 + .2 * smoothstep(.62, 0., length(l)) + max(line, knot) * .62)); emit += t.a * max(line, knot) * .4;
    for (int i = 0; i < 6; i++) { if (uRip[i].w > 1.6 || abs(uRip[i].y - vW.y) > .8) continue; float r = length(vW.xz - uRip[i].xz), a = uRip[i].w, k = smoothstep(.09, 0., abs(r - .12 - a * 1.25)) * pow(1. - a / 1.6, 2.); col += uRipC[i] * k * .5; emit += k * .35; }   // every step sends out a ring, like a sound
  } else if (vM == 2) { col = alb; emit = uGlow < 0. ? .06 : .55; }
  else if (vM == 3) { // water, still on top and falling at the side
    float w = n.y > .5 ? noise(vec2((vW.x + vW.z) * 5. - uTime * .5, (vW.x - vW.z) * 14. + sin(uTime * .5 + vW.x * 3.))) * .92 : noise(vec2((vW.x + vW.z) * 24., vW.y * 1.7 + uTime * 3.4)) * .7 + noise(vec2((vW.x - vW.z) * 60., vW.y * 4. + uTime * 7.)) * .3;
    vec3 base = mix(vec3(.24, .66, .82), uFace[0], .4); col = base * (.6 + .3 * w) + lit * .4 + smoothstep(.72, .95, w) * .22 * uFace[0]; emit = .06 + .2 * smoothstep(.8, 1., w); }
  else if (vM == 4) col = mix(col, bg, .7);
  if (vM < 2 || vM == 5) { float m = max(col.r, max(col.g, col.b)); if (m > .78) col *= (.78 + (m - .78) / (1. + (m - .78) * 2.6)) / m; }   // bright stone keeps its colour
  col += alb * max(uGlow, 0.); emit += max(uGlow, 0.) * .5;
  if (uMirror > 0.) { col = mix(col, bg, .25 + .5 * smoothstep(0., 5., vW.y - uSea)); emit *= .5; }
  else if (uSea < -50. || vM == 4) { float f = smoothstep(uFloor + .2, uFloor - 4.4, vW.y); if (vM != 4) { col = mix(col, bg, f * f * (3. - 2. * f)); emit *= 1. - f; } }
  else col = mix(col, bg, .5 * smoothstep(1.7, 0., vW.y - uSea) * smoothstep(0., .9, abs(n.x) + abs(n.z)));                 // mist lies on the water
  col = mix(bg, col, uFade); if (vM == 4) { o = vec4(col, (1. - smoothstep(0., .43, vK)) * uFade); return; } o = vec4(col, min(1., emit) * uFade * uAlpha); if (uAlpha < 1.) o.a = uAlpha;
}`;
const BVS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.,-1.), vec2(3.,-1.), vec2(-1.,3.)); out vec2 u; void main(){ u = P[gl_VertexID] * .5 + .5; gl_Position = vec4(P[gl_VertexID], 0., 1.); }`;
const BFS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; ${SKY}
uniform vec2 uSize; uniform float uStars, uTime, uDrift; uniform vec3 uOrbC; uniform vec3 uOrb;
void main(){ vec3 c = sky(u.y); float m = min(uSize.x, uSize.y); vec2 px = u * uSize / m, at = uOrb.xy * uSize / m, d = px - at; float r = length(d), e = 0.;
  float veil = noise(vec2(px.x * 1.4 - uTime * .012, px.y * 4.)) * .6 + noise(vec2(px.x * 3.1 - uTime * .02, px.y * 9.)) * .4; c += mix(vec3(-.035), vec3(.05), veil) * smoothstep(0., .5, u.y);
  c += uOrbC * (.3 * exp(-r * 4.6) + .16 * exp(-r * 13.)); float disc = smoothstep(uOrb.z + .002, uOrb.z - .002, r), mark = noise(d * 60. / (uOrb.z * 14.)) * .55 + noise(d * 24. / (uOrb.z * 14.)) * .45; c = mix(c, uOrbC * (.96 - .1 * smoothstep(.42, .72, mark) * step(.1, uStars)) * mix(1.04, uStars < .1 ? .97 : .86, smoothstep(0., uOrb.z, r) * smoothstep(-.03, .05, dot(d, vec2(.7, -.7)) + .02)), disc); e = disc * .07;
  if (uStars > 0.) for (int k = 0; k < 2; k++) { float s = k == 0 ? 24. : 52.; vec2 g = px * s + vec2(uDrift * s * .04, 0.), i = floor(g); float h = hash(i + float(k) * 7.); if (h > .83) { vec2 q = fract(g) - vec2(hash(i + 3.1), hash(i + 7.7)) * .8 - .1; float b = smoothstep(k == 0 ? .1 : .13, 0., length(q)); b += (k == 0 && h > .975 ? 1. : 0.) * smoothstep(.3, 0., length(q)) * smoothstep(.02, 0., min(abs(q.x), abs(q.y))) * .8;
    b *= uStars * smoothstep(.25, .8, u.y) * (.55 + .45 * sin(uTime * (.6 + h) + h * 90.)) * smoothstep(uOrb.z, uOrb.z + .05, r) * (k == 0 ? 1. : .45); c += b; e += b * .4; } }
  // long thin clouds, very slow
  for (int i = 0; i < 5; i++) { float f = float(i), y = .14 + f * .16, x = u.x * uSize.x / m * .9 + uTime * (.006 + .003 * f) + f * 1.7, w = noise(vec2(x * 1.6, f * 9.)), h = .012 + .02 * noise(vec2(x * 2.3, f * 5. + 3.)); float k = smoothstep(.45, .8, w) * smoothstep(h, h * .2, abs(u.y - y - .01 * sin(x * 3.))); c = mix(c, mix(uSky[2], uOrbC, .4), .17 * k); }
  o = vec4(c, e); }`;
const SVS = `#version 300 es
uniform mat4 uView; uniform vec3 uMid; uniform float uSea; out vec3 vW; out float vS; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vW = vec3(uMid.x + q.x * 60., uSea, uMid.z + q.y * 60.); gl_Position = uView * vec4(vW, 1.); vS = gl_Position.y * .5 + .5; }`;
const SFS = `#version 300 es
precision highp float; in vec3 vW; in float vS; out vec4 o; ${SKY}
uniform sampler2D uHigh; uniform vec3 uOrbC; uniform vec2 uOrbAt; uniform float uTime, uFade, uWide, uNight;
float near(vec2 p){ vec2 g = floor(p + .5), l = p - g; float r = 9.; for (int i = 0; i < 9; i++) { vec2 d = vec2(float(i % 3 - 1), float(i / 3 - 1)); ivec2 c = ivec2(g + d) + 6; if (c.x < 0 || c.y < 0 || c.x > 23 || c.y > 23 || texelFetch(uHigh, c, 0).r < -50.) continue; r = min(r, length(max(vec2(0.), abs(d) * (.5 - l * d)))); } return r; }
void main(){ float u = (vW.x - vW.z) * .7071, v = (vW.x + vW.z) * .7071, x = gl_FragCoord.x / uWide; vec3 deep = mix(sky(.9), sky(.4), mix(.3, .55, uNight)), c = mix(deep * mix(.94, .8, uNight), sky(.3), smoothstep(.06, .58, vS) * mix(.5, .7, uNight));
  float w = noise(vec2(u * .55 + uTime * .1, v * 4. - uTime * .22)), k = smoothstep(.74, .84, w); c += k * .045 * uOrbC;
  float way = exp(-pow((x - uOrbAt.x) * 6.5, 2.)), g = smoothstep(.5, .85, noise(vec2(u * .9 - uTime * .16, v * 6.5 + uTime * .4))) * way * smoothstep(-.1, .5, vS); c += g * uOrbC * mix(.16, .34, uNight);
  float r = near(vW.xz), ring = smoothstep(.05, 0., abs(r - .1 - .05 * sin(uTime * 1.1 + u * 3.)) ) * .5 + smoothstep(.035, 0., abs(r - .3 - .07 * sin(uTime * .8 + v * 2.))) * .22; c += ring * uOrbC * mix(.2, .32, uNight);
  o = vec4(c, (.66 + .2 * k * way) * smoothstep(.62, .36, vS) * uFade); }`;
// every small light is a square facing you: 0 a glow, 1 a paper lantern, 2 a spark
const GVS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in float k; uniform mat4 uView; uniform vec2 uPx; out vec2 u; out vec4 c; flat out int kind;
void main(){ u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; c = b; kind = int(k + .5); gl_Position = uView * vec4(a.xyz, 1.) + vec4(u * a.w * uPx, -.02, 0.); }`;
const GFS = `#version 300 es
precision highp float; in vec2 u; in vec4 c; flat in int kind; out vec4 o; void main(){ float r = length(u), a, e = 0.;
  if (kind == 0) a = pow(max(0., 1. - r), 2.4); else if (kind == 1) { float w = .36 + .1 * u.y - .22 * smoothstep(.45, .62, u.y); a = smoothstep(w + .04, w - .04, abs(u.x)) * smoothstep(.6, .54, abs(u.y)) * (.62 + .5 * smoothstep(.4, -.5, u.y)) + .22 * pow(max(0., 1. - r), 2.); e = a * .7; }
  else { a = pow(max(0., 1. - r), 5.) + smoothstep(.09, 0., abs(u.x)) * pow(max(0., 1. - abs(u.y)), 3.) * .6 + smoothstep(.09, 0., abs(u.y)) * pow(max(0., 1. - abs(u.x)), 3.) * .6; e = a * .5; }
  o = vec4(c.rgb * a * c.a, e * c.a); }`;
const DOWN = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uT; uniform vec2 uStep; uniform int uFirst; vec4 s(vec2 d){ vec4 c = texture(uT, u + d * uStep); return uFirst == 1 ? vec4(c.rgb * c.a, 1.) : c; }
void main(){ o = s(vec2(0.)) * .2 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .075; }`;
const UP = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uT; uniform vec2 uStep; uniform float uK; vec4 s(float x, float y){ return texture(uT, u + vec2(x, y) * uStep); }
void main(){ o = (s(0., 0.) * 4. + (s(1., 0.) + s(-1., 0.) + s(0., 1.) + s(0., -1.)) * 2. + s(1., 1.) + s(-1., 1.) + s(1., -1.) + s(-1., -1.)) / 16. * uK; }`;
const LAST = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uT, uB; uniform float uBloom, uEdge; ${NOISE}
void main(){ vec3 c = texture(uT, u).rgb + texture(uB, u).rgb * uBloom; vec2 d = (u - .5) * vec2(1., .92); c *= 1. - uEdge * smoothstep(.32, .78, length(d)); c = mix(c, c * c * (3. - 2. * c), .16); c += (hash(gl_FragCoord.xy) - .5) / 200.; o = vec4(c, 1.); }`;

/* ---------- plumbing ---------- */
let cv, gl, P = {}, mesh = {}, tex = {}, target = null, shadow = null, inst, W = 0, H = 0, dpr = 1, lost = false, grade = 0, slow = 0;
let L, Ht = {}, look = LOOK[0], here = null, from = null, born = -99, clock = 0, sink = null, box = { top: 120, bottom: 200 }, calm = false, cam = null, press = {}, face = [], swing = [], rings = [], flying = [], sent = [], bits = [], lastStep = {};
const trailPx = new Uint8Array(16 * 16 * 4), sprites = new Float32Array(700 * 9); let count = 0;
function program(vs, fs, list) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
  gl.linkProgram(p); return { p, ...Object.fromEntries(list.split(' ').map(n => [n, gl.getUniformLocation(p, n)])) } }
function upload(s) { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36], [4, 1, 40]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, SIZE * 4, o) }); gl.bindVertexArray(null); return { vao, b, n: s.v.length / SIZE } }
const free = m => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.b) } };
const picture = (w, h, inner, format, type, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t };
const frameFor = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f };
function init(canvas, still) {
  cv = canvas; calm = still; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true }); cv.addEventListener('webglcontextrestored', () => { lost = false; here = target = null; setup(); if (L) { resize(); build() } });
  setup(); return true;
}
function setup() {
  P = { main: program(VS, FS, 'uView uModel uTint uTrail uHigh uShadow uSunView uSun uShade uTexel uLit uTime uAge uGlow uFade uAlpha uFloor uSea uMirror uFlat uSky uFace uLampP uLampC uRip uRipC'),
    back: program(BVS, BFS, 'uSky uSize uStars uTime uOrbC uOrb uDrift'), sea: program(SVS, SFS, 'uSky uView uMid uSea uHigh uOrbC uOrbAt uTime uFade uWide uNight'), glow: program(GVS, GFS, 'uView uPx'), down: program(BVS, DOWN, 'uT uStep uFirst'), up: program(BVS, UP, 'uT uStep uK'), last: program(BVS, LAST, 'uT uB uBloom uEdge') };
  tex = { trail: picture(16, 16, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST), high: picture(24, 24, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST) };
  const size = grade > 1 ? 1024 : 2048, d = picture(size, size, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); shadow = { f, d, size };
  inst = { vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(inst.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); gl.bufferData(gl.ARRAY_BUFFER, sprites.byteLength, gl.DYNAMIC_DRAW); [[0, 4, 0], [1, 4, 16], [2, 1, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(i, 1) }); gl.bindVertexArray(null);
  gl.enable(gl.DEPTH_TEST); mesh = {}; for (const [k, f] of Object.entries(THINGS)) { const s = new Shape(); f(s); mesh[k] = upload(s) }
}
// The picture is painted at the size of the screen with smooth edges, then a few smaller copies carry the glow.
function targets() {
  const w = cv.width, h = cv.height; if (target && target.w === w && target.h === h) return;
  if (target) { for (const f of [target.f, target.r, ...target.g.map(g => g.f)]) gl.deleteFramebuffer(f); for (const t of [target.t, ...target.g.map(g => g.t)]) gl.deleteTexture(t); for (const b of [target.c, target.d]) gl.deleteRenderbuffer(b) }
  const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), t = picture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), r = frameFor(t), f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  const g = []; for (let i = 1; i <= 5; i++) { const a = Math.max(2, w >> i), b = Math.max(2, h >> i), q = picture(a, b, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); g.push({ w: a, h: b, t: q, f: frameFor(q) }) } target = { w, h, t, r, f, c, d, g };
}

/* ---------- things that move ---------- */
const THINGS = {
  body: s => { s.paint([1, 1, 1]).lathe(0, 0, 0, [[0, .012], [.2, .012], [.208, .035], [.176, .17], [.13, .33], [.094, .46], [.076, .54]], 26, true); s.lathe(0, 0, -.016, [[.07, .52], [.118, .57], [.134, .64], [.12, .72], [.084, .8], [.04, .88], [.012, .94], [0, .96]], 24, true).lathe(0, 0, 0, [[.09, .02], [.09, .03]], 8) },
  scarf: s => { s.paint([1, 1, 1]).lathe(0, 0, 0, [[.084, .5], [.112, .525], [.106, .555], [.078, .572]], 22, true); s.place(-.03, .53, -.1, Math.PI, () => { for (let i = 0; i < 4; i++) { const y = -.02 - i * .055, z = .01 + i * .022; s.quad([-.035, y, z], [.035, y, z], [.037, y - .055, z + .022], [-.037, y - .055, z + .022], [0, .35, .94]) } }) },
  face: s => { s.paint('#fff0dd').ball(0, .632, .048, .096, 16); s.paint('#2a1c3a').ball(-.034, .64, .136, .013, 7, 1.6).ball(.034, .64, .136, .013, 7, 1.6) },
  staff: s => { s.paint('#4b3348').lathe(.2, 0, .13, [[.013, 0], [.011, .9], [0, .905]], 8); s.box(.191, .872, .13, .209, .89, .285).box(.11, .4, .05, .2, .432, .142) },
  lantern: s => { s.paint('#4b3348').box(-.004, -.05, -.004, .004, 0, .004).lathe(0, 0, 0, [[.012, -.035], [.062, -.072], [.062, -.084]], 6).lathe(0, 0, 0, [[.052, -.215], [.06, -.23], [.03, -.245]], 6); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.cos(a) * .052, z = Math.sin(a) * .052; s.box(x - .005, -.22, z - .005, x + .005, -.08, z + .005) } s.paint([1, 1, 1], M.LIGHT).lathe(0, 0, 0, [[.03, -.215], [.045, -.19], [.045, -.11], [.03, -.085]], 10, true) },
  mark: s => { const p = [[0, 1.27, 0], [.05, 1.19, 0], [0, 1.19, .05], [-.05, 1.19, 0], [0, 1.19, -.05], [0, 1.11, 0]]; s.paint([1, 1, 1], M.LIGHT); for (let i = 1; i <= 4; i++) { const j = i % 4 + 1; s.tri(p[0], p[i], p[j], [0, 1, 0]); s.tri(p[5], p[j], p[i], [0, 1, 0]) } },
  plate: s => s.paint([1, 1, 1]).lathe(0, 0, 0, [[.35, 0], [.35, .045], [.325, .075], [.26, .075], [.25, .06], [0, .06]], 40),
  bars: s => { s.paint([1, 1, 1]); for (let i = 0; i < 4; i++) { const x = -.255 + i * .17, h = i === 1 || i === 2 ? .78 : .68; s.box(x - .024, 0, -.024, x + .024, h, .024).spire(x, h, 0, .036, .09) } s.box(-.32, .16, -.032, .32, .215, .032).box(-.32, .5, -.032, .32, .555, .032) },
  half: s => { s.paint([1, 1, 1]); for (let i = 0; i < 2; i++) { const x = .085 + i * .17, h = i ? .68 : .78; s.box(x - .024, 0, -.024, x + .024, h, .024).spire(x, h, 0, .036, .09) } s.box(0, .16, -.032, .32, .215, .032).box(0, .5, -.032, .32, .555, .032) },
  bell: s => { s.paint('#f6c04a').lathe(0, 0, 0, [[0, 0], [.03, 0], [.07, -.03], [.092, -.12], [.13, -.2], [.135, -.215], [.1, -.215], [0, -.12]], 24, true).ball(0, -.225, 0, .032, 10) },
  note: s => { s.paint('#ffd35a').ball(-.05, 0, 0, .085, 16, .78); s.box(.012, 0, -.016, .042, .33, .016); s.box(.042, .25, -.016, .15, .33, .016).box(.12, .17, -.016, .15, .25, .016) },
  // the wheel of the music box: it turns with every step
  wheel: s => { s.paint('#f2b94c'); const n = 40; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, p = (r, t, z) => [Math.cos(t) * r, Math.sin(t) * r, z]; s.quad(p(.33, a, .07), p(.41, a, .07), p(.41, b, .07), p(.33, b, .07), [0, 0, 1]); s.quad(p(.41, a, 0), p(.41, b, 0), p(.41, b, .07), p(.41, a, .07), [Math.cos(a), Math.sin(a), 0]); s.quad(p(.33, a, .07), p(.33, b, .07), p(.33, b, 0), p(.33, a, 0), [-Math.cos(a), -Math.sin(a), 0]) }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), q = (r, w) => [c * r - d * w, d * r + c * w]; const bar = (r0, r1, w, z0, z1) => { const [a0, a1, a2, a3] = [q(r0, -w), q(r1, -w), q(r1, w), q(r0, w)]; s.quad([...a0, z1], [...a1, z1], [...a2, z1], [...a3, z1], [0, 0, 1]); s.quad([...a1, z0], [...a2, z0], [...a2, z1], [...a1, z1], [c, d, 0]); s.quad([...a2, z0], [...a3, z0], [...a3, z1], [...a2, z1], [-d, c, 0]); s.quad([...a0, z0], [...a1, z0], [...a1, z1], [...a0, z1], [d, -c, 0]) }; bar(.4, .48, .035, .01, .06); if (i % 2 === 0) bar(.05, .34, .018, .015, .05) } for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2; s.tri([0, 0, .09], [Math.cos(a) * .08, Math.sin(a) * .08, .09], [Math.cos(b) * .08, Math.sin(b) * .08, .09], [0, 0, 1]) } },
  bulb: s => s.paint([1, 1, 1], M.LIGHT).box(-.036, -.055, -.036, .036, .055, .036),
  bird: s => { s.paint([1, 1, 1]); s.tri([0, 0, .11], [0, 0, -.05], [.2, .04, .03], [0, 1, 0]); s.tri([.2, .04, .03], [0, 0, -.05], [.2, .035, -.035], [0, 1, 0]); s.tri([.2, .04, .03], [.2, .035, -.035], [.46, .0, -.12], [0, 1, 0]); s.tri([0, 0, -.05], [0, 0, -.05], [.03, 0, -.17], [0, 1, 0]) },
  boat: s => { s.paint('#7a4b52'); for (const q of [1, -1]) { s.quad([-.42, .16, 0], [-.2, .13, .13 * q], [-.14, 0, .06 * q], [-.3, 0, 0], [0, .2, q]); s.quad([-.2, .13, .13 * q], [.2, .13, .13 * q], [.14, 0, .06 * q], [-.14, 0, .06 * q], [0, .2, q]); s.quad([.2, .13, .13 * q], [.44, .19, 0], [.3, 0, 0], [.14, 0, .06 * q], [0, .2, q]) } s.paint('#a87468').quad([-.42, .15, 0], [-.2, .12, .13], [.2, .12, .13], [.44, .17, 0], [0, 1, 0]); s.quad([-.42, .15, 0], [-.2, .12, -.13], [.2, .12, -.13], [.44, .17, 0], [0, 1, 0]); s.paint('#4b3348').box(-.012, .1, -.012, .012, .95, .012); s.paint([1, 1, 1]); for (let i = 0; i < 5; i++) { const y = .22 + i * .14, w = .34 * (1 - i / 5), v = .34 * (1 - (i + 1) / 5); s.quad([.02, y, 0], [.02 + w, y, .07 * w * 3], [.02 + v, y + .14, .07 * v * 3], [.02, y + .14, 0], [-.3, .2, 1]) } s.tri([-.02, .24, 0], [-.26, .24, .03], [-.02, .82, 0], [-.2, .2, 1]) },
  disc: s => { s.paint([0, 0, 0]); s.lathe(0, 0, 0, [[.21, 0], [0, .001]], 24) }
};
for (const k of 'abce') THINGS['sign_' + k] = s => s.paint([1, 1, 1], M.LIGHT).sign(k, 0, .15);

/* ---------- a new place ---------- */
function build() {
  frame(); if (here) { free(here.world); free(here.far) } const w = G.WORLD.build(L, Ht, look, cam); here = { ...w, world: upload(w.shape), far: upload(w.beyond), size: w.shape.v.length / SIZE }; delete here.shape; delete here.beyond; frame(); press = {}; swing = []; rings = []; bits = []; lastStep = {};
  gl.bindTexture(gl.TEXTURE_2D, tex.high); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 24, 24, 0, gl.RED, gl.FLOAT, w.high);
  // the moon stands behind, but its light comes over your shoulder, from the same side
  const right = look.orb[1] > .5, l = Math.hypot(.5, .8, .24), sun = right ? [.5 / l, .8 / l, -.24 / l] : [-.24 / l, .8 / l, .5 / l], keys = Object.keys(Ht).map(k => k.split(',').map(Number)), mid = [0, 1].map(i => (Math.min(...keys.map(k => k[i])) + Math.max(...keys.map(k => k[i]))) / 2), rad = Math.max(...keys.map(k => Math.hypot(k[0] - mid[0], k[1] - mid[1]))) + 3.4;
  const a = [sun[2], 0, -sun[0]], n = Math.hypot(...a), r = a.map(v => v / n), u = [sun[1] * r[2] - sun[2] * r[1], sun[2] * r[0] - sun[0] * r[2], sun[0] * r[1] - sun[1] * r[0]], c = [mid[0], 0, mid[1]], d = 14; here.sun = sun; here.right = right;
  here.sunView = new Float32Array([r[0] / rad, u[0] / rad, -sun[0] / d, 0, r[1] / rad, u[1] / rad, -sun[1] / d, 0, r[2] / rad, u[2] / rad, -sun[2] / d, 0, -dot(c, r) / rad, -dot(c, u) / rad, dot(c, sun) / d, 1]); here.texel = 1 / shadow.size;
}

/* ---------- the camera ---------- */
function basis(yaw) { const e = Math.asin(1 / Math.sqrt(3)), c = Math.cos(e), v = [Math.sin(yaw) * c, Math.sin(e), Math.cos(yaw) * c], r = [Math.cos(yaw), 0, -Math.sin(yaw)]; return { v, r, u: [v[1] * r[2] - v[2] * r[1], v[2] * r[0] - v[0] * r[2], v[0] * r[1] - v[1] * r[0]] } }
// Fit the path, the door and everyone on it between the title and the controls.
function frame() {
  const b = basis(Math.PI / 4), pts = []; for (const k in Ht) { const [x, z] = k.split(',').map(Number); for (const a of [-.5, .5]) for (const c of [-.5, .5]) pts.push([x + a, Ht[k], z + c]); pts.push([x, Ht[k] + (tile(L, x, z) === '*' || R.isGate(tile(L, x, z)) ? 1.5 : 1.05), z]) }
  if (here && here.doorway && here.of === L) { const [x, z] = here.doorway.cell; pts.push([x - .52, here.doorway.y, z + .52], [x + .52, here.doorway.y + .8, z - .52], [x, here.doorway.y + 1.5, z]) }
  if (L.free) pts.push([0, Ht[[0, 0]] + 2.5, 0]);
  if (here && here.porch && here.of === L) pts.push([here.porch[0], Ht[R.start(L)] + 2.45, here.porch[1]]);
  const a = pts.map(p => dot(p, b.r)), c = pts.map(p => dot(p, b.u)), x0 = Math.min(...a), x1 = Math.max(...a), y0 = Math.min(...c) - (look.sea ? 1.2 : .7), y1 = Math.max(...c), high = Math.max(80, H - box.top - box.bottom), left = box.left || 0, wide = W - (box.right || 0) - left, size = Math.min((wide - 24) / (x1 - x0), high / (y1 - y0), 100);
  const mid = [0, 1, 2].map(j => b.r[j] * (x0 + x1) / 2 + b.u[j] * (y0 + y1) / 2); cam = { ...b, mid, size, high: y1 + .15, cx: left + wide / 2, cy: box.top + high / 2 };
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
const sharp = () => { const d = window.devicePixelRatio || 1; return grade ? Math.min(d, grade > 1 ? 1 : 1.5) : Math.max(1.5, Math.min(2, d)) };
function resize(b) { if (b) box = b; dpr = sharp(); W = cv.clientWidth || 1; H = cv.clientHeight || 1; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } if (L) frame() }
function level(l, quick) { L = l; from = here ? look : null; look = l.look || LOOK[G.LEVELS.indexOf(l)]; Ht = R.heights(l); face = []; sink = null; born = calm ? clock - 9 : clock - (quick ? .7 : 0); if (!lost) { build(); here.of = L; frame() } return look }
// The palace goes under again before the next one rises
const leave = () => { if (calm) return Promise.resolve(); sink = clock; return new Promise(r => setTimeout(r, 620)) };
// Paper lanterns, one for each of you
function release(list, spread = 1) { list.forEach((c, i) => { const x = Math.random() * 2 - 1, s = .7 + Math.random() * .6; sent.push({ t: clock + i * .28 * spread + Math.random() * .2, x, y: Math.random(), s, w: Math.random() * 6, c: lamp[c % 5], near: s > 1 && (list.length < 30 || Math.abs(x) > .5) }) }); if (sent.length > 160) sent.splice(0, sent.length - 160) }

/* ---------- where everybody is ---------- */
const surface = (x, z) => { const p = [Math.round(x), Math.round(z)], h = Ht[p], f = L.st && R.FALL[L.st[p]]; return h === undefined ? null : f ? h - ((x - p[0]) * f[0] + (z - p[1]) * f[1] + .5) : h };
function stand(p, q, f, late) { // between two tiles; during a performance the step lands exactly on its note
  const k = late ? clamp((f - .42) / .58) : f, e = k * k * (3 - 2 * k), x = p[0] + (q[0] - p[0]) * e, z = p[1] + (q[1] - p[1]) * e, a = surface(...p), b = surface(...q), moving = !same(p, q) && k > 0 && k < 1, jump = moving && Math.abs(a - b) > .9; const y = jump ? a + (b - a) * e * e : surface(x, z) ?? a + (b - a) * e;
  return { x, z, go: moving ? Math.sin(k * Math.PI) : 0, y: y + (moving ? Math.sin(k * Math.PI) * (jump ? .42 : .09) : 0) };
}
function people(o) {
  if (o.road) return crowd(o); const { E, vt, late, cur } = o, T = L.T, out = [], loop = o.loop && vt > T, k = loop ? 0 : Math.floor(vt), f = vt - Math.floor(vt), first = {}, door = here.doorway;
  E.forEach((p, i) => { if (p) for (const c of [at(p, k), at(p, k + 1)]) if (tile(L, ...c) === '~') { const n = p.findIndex(q => same(q, c)); if (!(c in first) || n < first[c][0]) first[c] = [n, i] } });
  E.forEach((p, i) => { if (!p) return; const a = at(p, k), b = at(p, k + 1), on = f < .5 ? a : b, w = stand(a, b, f, late), fig = { i, ...w, on, k: 1, live: p === cur, turn: 0 };
    let d = [b[0] - a[0], b[1] - a[1]]; for (let j = k; !d[0] && !d[1] && j > 0; j--) { const u = at(p, j), v = at(p, j - 1); d = [u[0] - v[0], u[1] - v[1]] } fig.want = d[0] || d[1] ? Math.atan2(d[0], d[1]) : Math.PI / 4;
    if (tile(L, ...on) === '~') { if (first[on] && first[on][1] === i) { fig.y -= .5; fig.wet = true } else fig.y += .04 }
    // whoever is home goes in, and a window lights up
    const g = p.findIndex(q => tile(L, ...q) === 'G'); fig.home = 0; if (door && g >= 0) enter(fig, clamp((loop ? 0 : vt) - g - .15));
    if (loop) fig.k *= f < .5 ? 1 - f * 2 : f * 2 - 1; out.push(fig) });
  // friends on one tile make room for each other
  out.forEach(a => { const m = out.filter(b => same(a.on, b.on) && !b.home); if (m.length > 1 && !a.home && tile(L, ...a.on) !== '~') { const j = m.indexOf(a) - (m.length - 1) / 2; a.x += j * .2; a.z -= j * .2 } });
  return out;
}
function enter(fig, t) { fig.home = t; if (t) { const c = here.doorway.cell; fig.x += (c[0] - fig.x) * t * .72; fig.z += (c[1] - fig.z) * t * .72; fig.want = here.doorway.turn + Math.PI; fig.k *= Math.max(0, 1 - Math.max(0, t - .45) * 2.2) } }
// On the road home everyone follows the one before, without end
let track = null;
function crowd(o) {
  if (!track || track.of !== L) { const p = [R.start(L)], seen = { [p[0]]: 1 }; for (;;) { const q = p[p.length - 1], n = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(d => [q[0] + d[0], q[1] + d[1]]).find(c => tile(L, ...c) !== null && !seen[c]); if (!n) break; seen[n] = 1; p.push(n) } track = Object.assign(p, { of: L }) }
  const n = o.road.length, gap = 1.45, span = Math.max(n * gap, track.length + 3), out = [];
  for (let j = 0; j < n; j++) { let u = o.vt - j * gap; if (!o.once) u = ((u % span) + span) % span; if (u < 0 || u > track.length + 1.2) continue; const k = Math.min(track.length - 1, Math.floor(u)), a = track[k], b = at(track, k + 1), f = Math.min(1, u - k), w = stand(a, b, k >= track.length - 1 ? 0 : f), d = same(a, b) ? [0, 1] : [b[0] - a[0], b[1] - a[1]], fig = { i: o.road[j] % 5, j, ...w, on: a, k: clamp(u * 1.5), live: true, turn: 0, want: Math.atan2(d[0], d[1]), home: 0 }; enter(fig, clamp(u - track.length + 1)); out.push(fig) }
  return out;
}

/* ---------- one picture ---------- */
// a place, turned around the vertical axis, leaning forward and rolling sideways
function mat(x, y, z, turn = 0, k = 1, roll = 0, lean = 0) { const c = Math.cos(turn) * k, s = Math.sin(turn) * k, a = Math.cos(roll), b = Math.sin(roll), l = Math.cos(lean), m = Math.sin(lean); return new Float32Array([c * a + s * m * b, l * b * k, -s * a + c * m * b, 0, -c * b + s * m * a, l * a * k, s * b + c * m * a, 0, s * l, -m * k, c * l, 0, x, y, z, 1]) }
const move = (m, x, y, z) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
const ID = mat(0, 0, 0), light = (x, y, z, size, c, a, kind = 0) => { if (count < 700 && a > .003) sprites.set([x, y, z, size, c[0], c[1], c[2], a, kind], count++ * 9) };
const around = (a, b, d) => [0, 1, 2].map(j => cam.mid[j] + cam.r[j] * a + cam.u[j] * b - cam.v[j] * d);

function draw(o) {
  if (lost || !L || !here) return; clock = o.t; pace(o.dt); targets(); const age = Math.max(0, clock - born), gone = sink === null ? 0 : clamp((clock - sink) / .6), ease = calm ? 1 : (1 - Math.pow(1 - Math.min(1, age / 1.7), 4)), show = Math.min(1, ease * 1.15) * (1 - gone), still = calm ? 0 : clock, E = o.E || [], vt = o.vt, whole = E.filter(Boolean), now = Math.floor(vt + (o.late ? .02 : .4)), w = cv.width, h = cv.height;
  const V = view(Math.PI / 4 - (1 - ease) * 1.25, (1 - ease) * -1.6 + gone * gone * 2.2), hexs = a => a.map(hex), sky = hexs(look.sky), skies = (from && ease < 1 ? hexs(from.sky).map((c, i) => mix(c, sky[i], ease)) : sky).flat(), who = people(o), shine = look.night, quick = calm ? 1 : Math.min(1, o.dt * 12), sea = here.sea ?? -99, rise = wait => { const l = 1 - clamp((age - wait) / .85); return calm ? 0 : l * l * l * 6 };
  count = 0;

  /* everybody, and what they do to the place */
  const lights = new Float32Array(32), tones = new Float32Array(24); let n = 0; const shineOn = (x, y, z, c, a) => { if (n < 8 && a > 0) { lights.set([x, y, z, a], n * 4); tones.set(c, n * 3); n++ } };
  who.forEach(f => { const id = f.j ?? f.i; let d = f.want - (face[id] ?? f.want); d = Math.atan2(Math.sin(d), Math.cos(d)); face[id] = (face[id] ?? f.want) + d * (calm || o.dt > .2 ? 1 : Math.min(1, o.dt * 13)); f.turn = face[id]; f.y -= rise(0);
    const s = swing[id] = swing[id] || { a: 0, v: 0, x: f.x, z: f.z }, step = calm ? 0 : clamp(Math.hypot(f.x - s.x, f.z - s.z) / Math.max(.008, o.dt), 0, 5); s.x = f.x; s.z = f.z; s.v += (-s.a * 60 - s.v * 3.2 + (step - (s.p || 0)) * 9) * Math.min(.03, o.dt); s.p = step; s.a = clamp(s.a + s.v * Math.min(.03, o.dt), -.7, .7);
    const shake = o.shake && f.live && !f.j ? Math.sin(o.shake * 18) * o.shake * .06 : 0, size = f.k * (f.live ? 1.1 : 1.04); f.m = mat(f.x + shake, f.y, f.z - shake, f.turn, size, calm ? 0 : Math.sin(clock * 1.7 + f.i) * .012 + Math.sin(vt * Math.PI * 2 + f.i) * .05 * f.go, f.go * .16); f.hook = move(f.m, .2, .872, .272); f.lm = mat(...f.hook, f.turn, size, 0, s.a * .8 + (calm ? 0 : Math.sin(clock * 1.9 + f.i * 2) * .05)); f.at = move(f.lm, 0, -.15, 0);
    const flick = calm ? 1 : 1 + .04 * Math.sin(clock * 9 + f.i * 4) + .03 * Math.sin(clock * 23 + f.i); f.b = (f.live ? 1.1 : .82) * flick * f.k; shineOn(...f.at, lamp[f.i], f.b * shine); light(...f.at, .7 * f.k, lamp[f.i], (.14 + .12 * shine) * f.b) });
  if (here.doorway && show > .5) { const [dx, dz] = here.doorway.tile, c = here.doorway.cell, x = c[0] + (dx - c[0]) * .62, z = c[1] + (dz - c[1]) * .62, y = here.doorway.y + .4; if (n > 7) n = 7; shineOn(x, y, z, [1, .8, .46], .7 * shine); light(x, y, z, 1.1, [1, .82, .5], .24 * shine) }
  // rings that run out from every step
  if (!o.road) E.forEach((p, i) => { if (!p) return; const t = Math.min(now, p.length - 1), k = o.lap ? now + 1000 * o.lap : now; if (t > 0 && now < p.length && lastStep[i] !== k && lastStep[i] !== undefined && !same(p[t], p[t - 1]) && lastStep[i] < k) rings.unshift({ p: p[t], i, t: clock }); lastStep[i] = k }); else who.forEach(f => { const k = f.on + ''; if (lastStep[f.j] !== undefined && lastStep[f.j] !== k) rings.unshift({ p: f.on, i: f.i, t: clock }); lastStep[f.j] = k }); rings.length = Math.min(rings.length, 6);
  const rip = new Float32Array(24).fill(9), ripC = new Float32Array(18); if (!calm) rings.forEach((r, j) => { rip.set([r.p[0], Ht[r.p] ?? 0, r.p[1], clock - r.t], j * 4); ripC.set(lamp[r.i], j * 3) });
  // the light each walked tile keeps: brightest just after the step, and gone again when time runs back
  trailPx.fill(0); const lit = {}, mark = (c, i, since) => { const x = c[0] + 2, z = c[1] + 2, j = (z * 16 + x) * 4, a = .5 + .5 * Math.exp(-since * 1.1), had = trailPx[j + 3] / 255, m = had ? .6 : 1; for (let q = 0; q < 3; q++) trailPx[j + q] = trailPx[j + q] * (1 - m) + lamp[i][q] * 255 * m; trailPx[j + 3] = Math.max(had, a * Math.min(1, since + .4)) * 255; lit[c] = i };
  if (o.road) { const far = Math.max(-1, ...who.map(f => track.findIndex(c => same(c, f.on)))); track.forEach((c, k) => { const f = who.find(f => same(f.on, c)); if (f || k < far || !o.once) mark(c, f ? f.i : k % 5, f ? 0 : 3) }) } else E.forEach((p, i) => { if (p) for (let t = 0; t <= Math.min(vt, p.length - 1); t++) if (!t || !same(p[t], p[t - 1])) mark(p[t], i, vt - t) });
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.trail); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, trailPx);
  const lamps = here.lamps.map(p => { const on = lit[p.tile] !== undefined, c = on ? lamp[lit[p.tile]] : null; p.a = (p.a || 0) + ((on ? 1 : 0) - (p.a || 0)) * quick * .5; if (c) p.c = c; if (p.a > .02) { light(p.x, p.y, p.z, .5, p.c, .34 * p.a * (.4 + .6 * shine)); if (n < 8) shineOn(p.x, p.y + .05, p.z, p.c, .3 * p.a * shine) } return p });

  /* what is where: a list of things, drawn once for the shadows and once for the eye */
  const list = [], put = (k, m, tint = [1, 1, 1], g = 0, cast = true, own = 1) => list.push([k === 'world' ? here.world : mesh[k], m, tint, g, cast, own]), glowing = .1 + .12 * shine; put('world', ID);
  for (const k in here.gates) { const g = here.gates[k], y0 = g.y - rise(g.wait), is = !o.road && R.opened(L, E, g.c, Math.max(0, Math.round(vt)), { pad: true }); g.open += ((is ? 1 : 0) - g.open) * quick; const y = y0 - g.open * .98;
    if (g.open < .985) if (g.ks.length > 1) { put('half', mat(g.x, y, g.z, g.turn + Math.PI), sign[g.ks[0]], glowing); put('half', mat(g.x, y, g.z, g.turn), sign[g.ks[1]], glowing) } else put('bars', mat(g.x, y, g.z, g.turn), sign[g.ks[0]], glowing);
    // the signs lie on top of the gates, turned toward the viewer
    g.ks.forEach((q, i) => { const d = g.ks.length > 1 ? (i - .5) * .5 : 0, x = g.x + Math.cos(g.turn) * d, z = g.z - Math.sin(g.turn) * d; put('sign_' + q, mat(x, y0 + 1.41, z, Math.PI / 4, .82), [1, .97, .93], -1, false); if (g.open > .05) light(x, y0 + 1.4, z, .8, sign[q], .3 * g.open) }) }
  for (const k in Ht) { const [x, z] = k.split(',').map(Number), c = tile(L, x, z), y = Ht[k] - rise(Math.min(1.5, Math.hypot(x - R.start(L)[0], z - R.start(L)[1]) * .13));
    if (c && 'abc'.includes(c)) { const on = who.some(f => same(f.on, [x, z])), was = press[k] || 0; press[k] = was + ((on ? 1 : 0) - was) * quick; put('plate', mat(x, y - press[k] * .05, z), sign[c], glowing + .3 * press[k], false); put('sign_' + c, mat(x, y + .064 - press[k] * .05, z, Math.PI / 4), [1, .97, .93], press[k] > .5 ? 0 : -1, false); if (press[k] > .05) light(x, y + .1, z, .95, sign[c], .4 * press[k]);
      if (was < .3 && press[k] >= .3 && !calm) for (const q in here.gates) { const g = here.gates[q]; if (g.ks.includes(c)) for (let i = 0; i < 16; i++) bits.push({ t: clock + i * .035, a: [x, y + .1, z], b: [g.x, g.y + 1.4, g.z], c: sign[c], r: Math.random() - .5 }) } }    // a thread of light runs from the plate to its gates
    if (c === '*') { const hit = E.some(p => p && now > 0 && now < p.length && same(p[now], [x, z]) && !same(p[now - 1], [x, z])); press[k] = Math.max(hit ? 1 : 0, (press[k] || 0) - o.dt * .8); const along = tile(L, x + 1, z) !== null || tile(L, x - 1, z) !== null; put('bell', mat(x, y + 1.31, z, along ? Math.PI / 2 : 0, 1.15, calm ? 0 : Math.sin(clock * 11) * .5 * press[k]), [1, 1, 1], .12 + .4 * press[k]); if (press[k] > .03) light(x, y + 1.1, z, 1.5, [1, .85, .45], .6 * press[k]) }
    if (c === 'n' && !R.golden(L, whole, now)) { put('note', mat(x, y + .3 + (calm ? 0 : Math.sin(clock * 2.2) * .05), z, calm ? Math.PI / 4 : Math.PI / 4 + Math.sin(clock * .9) * .7, .95), [1, 1, 1], .3); light(x, y + .4, z, .85, [1, .8, .35], .4) } }
  here.wheels.forEach(q => put('wheel', mat(q.x, q.y - rise(q.wait), q.z, q.turn, 1, -vt * Math.PI / 6), [1, 1, 1], .06)); lamps.forEach(p => put('bulb', mat(p.x, p.y - rise(p.wait), p.z), mix([.32, .28, .42], mix(p.c || lamp[0], [1, 1, 1], .4), p.a || 0), 0, false));
  const folk = who.filter(f => f.k > .03), boats = () => { if (here.sea !== null) for (let i = 0; i < (look.boats || 0); i++) { const a = [-7.2, 7.6, -10.5][i] + Math.sin(still * .05 + i * 2) * 1.4, b = [2.4, 1, 4.6][i], q = [cam.mid[0] + a * .7071 + b * .7071, cam.mid[2] - a * .7071 + b * .7071]; put('boat', mat(q[0], sea + Math.sin(still * 1.1 + i) * .025, q[1], Math.PI / 4 + (i % 2 ? Math.PI : 0) + .2, 1.15, Math.sin(still * .9 + i) * .05), mix([1, 1, 1], hex(look.face[0]), .4)) } }; boats(); const crew = list.length; folk.forEach(f => { const g = f.live ? .17 : .13; put('body', f.m, cloak[f.i], g, true, .3); put('scarf', f.m, mix(lamp[f.i], [1, 1, 1], .3), g, true, .3); put('face', f.m, [1, 1, 1], .12, true, .2); put('staff', f.m, [1, 1, 1], 0, true, .4); put('lantern', f.lm, mix(lamp[f.i], [1, 1, 1], .45)); if (f.live && o.mark) put('mark', mat(f.x, f.y + (calm ? 0 : Math.sin(clock * 3) * .025), f.z, clock * 1.4), mix(lamp[f.i], [1, 1, 1], .4), 0, false) });

  const g = P.main, all = (V, only, a0 = 0, a1 = list.length) => { gl.uniformMatrix4fv(g.uView, false, V); for (const [m, a, t, e, cast, own] of list.slice(a0, a1)) { if (only && !cast) continue; gl.uniform1f(g.uLit, own); gl.uniformMatrix4fv(g.uModel, false, a); gl.uniform3fv(g.uTint, t); gl.uniform1f(g.uGlow, e); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n) } };
  gl.useProgram(g.p); gl.uniform1i(g.uTrail, 0); gl.uniform1i(g.uHigh, 1); gl.uniform1i(g.uShadow, 2); gl.uniform1f(g.uTime, still); gl.uniform1f(g.uAge, calm ? 99 : age); gl.uniform1f(g.uMirror, 0); gl.uniform1f(g.uSea, -99); gl.uniform1i(g.uFlat, 1); gl.uniform1f(g.uAlpha, 1); gl.uniform1f(g.uFade, show);
  /* shadows */
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.f); gl.viewport(0, 0, shadow.size, shadow.size); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); all(here.sunView, true); gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindTexture(gl.TEXTURE_2D, shadow.d); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.high); gl.activeTexture(gl.TEXTURE0);

  /* the sky */
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); const b = P.back, orb = hex(look.orb[0]), [ox, oy, oz] = moonAt();
  gl.useProgram(b.p); gl.uniform3fv(b.uSky, skies); gl.uniform2f(b.uSize, w, h); gl.uniform1f(b.uStars, look.stars); gl.uniform1f(b.uTime, still); gl.uniform1f(b.uDrift, still * .01); gl.uniform3fv(b.uOrbC, orb); gl.uniform3f(b.uOrb, ox, oy, oz); gl.drawArrays(gl.TRIANGLES, 0, 3);

  /* the palace */
  const faces = hexs(here.right ? [look.face[0], look.face[2], look.face[1]] : look.face).flat();
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.useProgram(g.p); gl.uniform1i(g.uFlat, 0); gl.uniform3fv(g.uSky, skies); gl.uniform3fv(g.uFace, faces); gl.uniform1f(g.uFloor, here.floor - .6); gl.uniformMatrix4fv(g.uSunView, false, here.sunView); gl.uniform3fv(g.uSun, here.sun); gl.uniform1f(g.uTexel, here.texel); const dark = .62 + .06 * (1 - shine); gl.uniform3f(g.uShade, dark, dark + .13, 1);
  gl.uniform4fv(g.uLampP, lights); gl.uniform3fv(g.uLampC, tones); gl.uniform4fv(g.uRip, rip); gl.uniform3fv(g.uRipC, ripC);
  const one = (m, a, t, e) => { gl.uniformMatrix4fv(g.uModel, false, a); gl.uniform3fv(g.uTint, t); gl.uniform1f(g.uGlow, e); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n) }; gl.uniform1f(g.uLit, 1); gl.uniformMatrix4fv(g.uView, false, V); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ZERO); one(here.far, ID, [1, 1, 1], 0); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
  if (look.birds && !calm) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1i(g.uFlat, 1); const wide = W / cam.size / 2 + 2, ink = mix(hex(look.face[2]), sky[0], .45); gl.uniform1f(g.uAlpha, .8 * show); for (let i = 0; i < look.birds; i++) { const a = (((i * .55 + (i % 2) * .4 + clock * .42) % (wide * 2.6)) - wide * 1.3), p = around(a, (H * .5 - box.top * .4) / cam.size * .62 + (i % 2 ? 1 : -1) * i * .16 + Math.sin(clock * .5 + i) * .12, 12), flap = Math.sin(clock * (6.5 + i % 3) + i * 1.7) * (Math.sin(clock * .6 + i) > -.3 ? .6 : .12); one(mesh.bird, mat(...p, Math.PI * .75, .62, flap), ink, 0); one(mesh.bird, otherWing(mat(...p, Math.PI * .75, .62, -flap)), ink, 0) } gl.uniform1i(g.uFlat, 0); gl.uniform1f(g.uAlpha, 1); gl.depthMask(true); gl.disable(gl.BLEND) }
  gl.uniform1f(g.uSea, sea); if (sea > -50) {
    gl.uniform1f(g.uMirror, 1); all(V); gl.uniform1f(g.uMirror, 0); const s = P.sea; gl.useProgram(s.p); gl.uniform3fv(s.uSky, skies); gl.uniformMatrix4fv(s.uView, false, V); gl.uniform3fv(s.uMid, cam.mid); gl.uniform1f(s.uSea, sea); gl.uniform1i(s.uHigh, 1); gl.uniform3fv(s.uOrbC, orb); gl.uniform2f(s.uOrbAt, ox, oy); gl.uniform1f(s.uTime, still); gl.uniform1f(s.uFade, show); gl.uniform1f(s.uWide, w); gl.uniform1f(s.uNight, clamp(shine)); gl.bindVertexArray(null);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(g.p) }
  all(V, false, 0, crew);
  /* soft things: a dark spot under everyone, and whoever is behind a wall still shows through it. Then the people themselves */
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.uniform1i(g.uFlat, 1); gl.uniform1f(g.uAlpha, .22); folk.forEach(f => { const y = surface(f.x, f.z); if (y !== null && !f.home && !f.wet) one(mesh.disc, mat(f.x, y + .006 - rise(0), f.z, 0, f.k), [.05, .03, .14], 0) });
  gl.depthFunc(gl.GREATER); gl.uniform1f(g.uAlpha, .42); folk.forEach(f => { if (!f.home && !f.wet) one(mesh.body, f.m, lamp[f.i], 0) }); gl.uniform1i(g.uFlat, 0); gl.uniform1f(g.uAlpha, 1); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); all(V, false, crew); gl.enable(gl.BLEND); gl.depthMask(false);

  /* small lights */
  if (here.doorway) { const c = here.doorway.cell, t = here.doorway.turn, k = here.doorway.k, inn = who.filter(f => f.home > .4); inn.slice(0, 5).forEach((f, j, a) => { const s = (j - (a.length - 1) / 2) * .17 * k, q = .42 * k + .02; light(c[0] + Math.cos(t) * s + Math.sin(t) * q, here.doorway.y + .74 * k, c[1] - Math.sin(t) * s + Math.cos(t) * q, .3, lamp[f.i], 1.3 * Math.min(1, (f.home - .4) * 2)) }) }
  bits = bits.filter(b => clock < b.t + .8); bits.forEach(b => { const k = clamp((clock - b.t) / .75), e = k * k * (3 - 2 * k); if (clock > b.t) light(b.a[0] + (b.b[0] - b.a[0]) * e + b.r * .16 * Math.sin(k * 3), b.a[1] + (b.b[1] - b.a[1]) * e + Math.sin(k * Math.PI) * 1.1, b.a[2] + (b.b[2] - b.a[2]) * e, .2, mix(b.c, [1, 1, 1], .35), 1.1 * Math.sin(k * Math.PI), 2) });
  if (!calm) for (let i = 0; i < (look.bugs || 0); i++) { const a = Math.sin(i * 91.7) * 5.5 + Math.sin(clock * .23 + i) * .6, b = Math.sin(i * 37.1) * 3 - 1.4 + Math.sin(clock * .31 + i * 2) * .4, p = around(a, b, -6), k = Math.pow(Math.max(0, Math.sin(clock * .8 + i * 2.1)), 3); light(...p, .12, [.85, 1, .55], k * .8 * show); light(...p, .035, [1, 1, .8], k * 1.4 * show) }
  sent = sent.filter(q => clock < q.t + 17); sent.forEach(q => { const t = clock - q.t; if (t < 0) return; const half = W / cam.size / 2, p = around(q.x * Math.min(half * .92, 6.5) + Math.sin(t * .6 + q.w) * .25, (cam.cy + box.bottom - H) / cam.size - .2 + q.y * 1.8 + t * .62 * (.8 + q.s * .3), q.near ? -9 : 8), a = Math.min(1, t) * Math.min(1, (17 - t) / 3), f = 1 + .08 * Math.sin(clock * 7 + q.w); const hue = mix(q.c.map(v => v * v), [1, .62, .26], .3); light(...p, .36 * q.s, hue, .7 * a * f, 1); light(...p, 1.05 * q.s, hue, .22 * a * f * (.5 + shine * .5)) });
  const s = P.glow; gl.useProgram(s.p); gl.uniformMatrix4fv(s.uView, false, V); gl.uniform2f(s.uPx, 2 * cam.size / W, 2 * cam.size / H); gl.bindVertexArray(inst.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sprites, 0, count * 9); gl.blendFunc(gl.ONE, gl.ONE); if (count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);

  /* the glow of the whole picture */
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.r); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); const { down, up, last } = P; let src = { t: target.t, w, h };
  gl.useProgram(down.p); gl.uniform1i(down.uT, 0); target.g.forEach((q, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(down.uStep, 1 / src.w, 1 / src.h); gl.uniform1i(down.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = q });
  gl.useProgram(up.p); gl.uniform1i(up.uT, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = target.g.length - 1; i > 0; i--) { const a = target.g[i], q = target.g[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(up.uStep, 1 / a.w, 1 / a.h); gl.uniform1f(up.uK, .72); gl.drawArrays(gl.TRIANGLES, 0, 3) } gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(last.p); gl.bindTexture(gl.TEXTURE_2D, target.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, target.g[0].t); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(last.uT, 0); gl.uniform1i(last.uB, 1); gl.uniform1f(last.uBloom, .3 + .4 * shine); gl.uniform1f(last.uEdge, .12 + .2 * clamp(shine)); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// The moon keeps clear of the words: below them on a tall screen, beside them on a flat one
const moonAt = () => { const [, x, y, r] = look.orb, k = r * (W < H ? 1.25 : 1); return W < H ? [x, Math.min(y, 1 - (box.top + 6) / H - k * W / H), k] : [box.right && x < .5 ? .5 : x, y, k] };
const otherWing = m => { for (let i = 0; i < 3; i++) m[i] = -m[i]; return m };
// If the pictures come too slowly, paint fewer dots.
function pace(dt) { if (document.hidden || dt <= 0 || clock - born < 2.5) { slow = 0; return } slow = Math.max(0, slow + (dt > .027 ? 1 : dt < .021 ? -1 : 0)); if (slow > 45 && grade < 2) { grade++; slow = 0; if (grade > 1) { setup(); if (L) { build(); here.of = L } } resize() } }
G.SCENE = { init, level, leave, release, resize, draw, project, spot, pick, LAMP, SIGN, ROAD, grade: () => grade, height: p => Ht[p], look: () => look, size: () => here && here.size };
})(window);
