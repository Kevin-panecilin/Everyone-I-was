// The view: a dark sheet of paper, five mountain ridges that are really five strings, and an instrument drawn with a gold brush.
// Sound is light here. Every step sends out a ring; wherever it passes, the gold lines, the pipes and the flecks in the paper light up.
// One frame: the paper, then the instrument and everyone on it, then silk ribbons and small lights, then the glow around all of it.
(function (G) {
const { Shape, M, hex, SIZE } = G.SHAPES, { LOOK, ROAD, SIGN } = G.WORLD, R = G.RULES, { same, at, tile } = R;
const LAMP = ['#ffc061', '#ff8fb8', '#6fe6f2', '#b79dff', '#c4f277'], CLOAK = ['#d9812a', '#d14a7e', '#1f97b4', '#7656d4', '#6fa636'];
const lamp = LAMP.map(hex), cloak = CLOAK.map(hex), sign = Object.fromEntries(Object.entries(SIGN).map(([k, v]) => [k, hex(v)]));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------- shaders ---------- */
const NOISE = `float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }`;
// The rings of sound, in points of the screen, so that they run on from the keys into the paper without a seam
const RINGS = `uniform vec4 uRing[8]; uniform vec3 uRingC[8]; uniform float uUnit;
vec4 rings(){ vec4 s = vec4(0.); for (int i = 0; i < 8; i++) { if (uRing[i].w <= .004) continue; float d = (length(gl_FragCoord.xy - uRing[i].xy) - uRing[i].z) / uUnit, k = uRing[i].w * (exp(-d * d * 34.) + (d < 0. ? .3 * exp(d * 1.5) : 0.)); s += vec4(uRingC[i] * k, k); } return s; }`;
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in float m; layout(location=4) in float wait;
uniform mat4 uView, uModel; uniform float uTime, uWide, uBuzz, uLate; uniform vec2 uPx; out vec3 vW, vN, vC; out float vWait; flat out int vM;
void main(){ vec4 w = uModel * vec4(p, 1.); vN = mat3(uModel) * n; vC = c; vWait = wait + uLate; vM = m > 9.5 ? 10 : m > 7.5 ? 8 : int(m + .5);
  if (vM == 10) { float a = m - 10.; w.xyz += vec3(sin(uTime * 2.3 - a * 13. + w.x * 3.), cos(uTime * 1.9 - a * 11. + w.z * 3.), 0.) * a * .22; }
  if (vM == 8 && uBuzz > 0.) w.x += sin(c.z * 3.14159) * sin(uTime * 83. + w.x * 40.) * uBuzz * .045;
  vW = w.xyz; gl_Position = uView * w;
  if (vM == 8) { vec4 b = uView * (w + vec4(vN * .05, 0.)); vec2 d = (b.xy - gl_Position.xy) * uPx; float l = length(d); if (l > 1e-5) gl_Position.xy += vec2(-d.y, d.x) / l * (m > 8.5 ? 1. : -1.) * c.x * uWide / uPx; gl_Position.z -= .0009; } }`;
const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vW, vN, vC; in float vWait; flat in int vM; out vec4 o; ${NOISE} ${RINGS}
uniform vec3 uTop, uBody[2], uLine, uStroke, uTint, uEye, uPaper; uniform vec4 uLampP[8]; uniform vec3 uLampC[8]; uniform sampler2D uTrail, uBeat, uHigh;
uniform float uTime, uAge, uGone, uGlow, uLit, uAlpha, uNight, uGlory, uHome; uniform int uFlat;
float high(vec2 p){ ivec2 g = ivec2(floor(p + .5)) + 6; return g.x < 0 || g.y < 0 || g.x > 23 || g.y > 23 ? -99. : texelFetch(uHigh, g, 0).r; }
// the foot of whatever stands on a key is a little darker
float open(vec3 p, vec3 n){ if (n.y < .5) return 1.; vec2 g = floor(p.xz + .5), l = p.xz - g; float s = 0.;
  for (int i = 0; i < 9; i++) { if (i == 4) continue; vec2 d = vec2(float(i % 3 - 1), float(i / 3 - 1)); float h = high(g + d) - p.y; if (h < .12) continue; vec2 e = abs(d) * (.5 - l * d); s = max(s, min(1., h * 1.3) * exp(-length(e) * 5.)); } return 1. - .4 * s; }
vec3 lights(vec3 p, vec3 n, bool all){ vec3 s = vec3(0.); for (int i = 0; i < 8; i++) { if (uLampP[i].w <= 0.) continue; vec3 d = uLampP[i].xyz - p; float r = length(d); if (r > 3.6) continue; s += uLampC[i] * uLampP[i].w * smoothstep(3.6, .6, r) / (1. + r * r * 1.7) * (all ? 1. : .3 + .7 * max(dot(n, d / max(r, .001)), 0.)); } return s / (1. + .95 * max(s.r, max(s.g, s.b))); }
void main(){
  if (uFlat == 1) { o = vec4(uTint, uAlpha); return; }
  float age = uAge - vWait; vec4 w = rings();
  if (vM == 8) { // the gold brush: a line is dark ink of gold until something sounds or shines near it
    float grow = clamp(age / .9, 0., 1.); grow = grow * (2. - grow); if (vC.z > grow || hash(floor(vW.xz * 9. + vW.y * 7.)) < uGone * 1.4 - .3) discard;
    float tip = grow < 1. ? smoothstep(.16, 0., grow - vC.z) : 0., b = vC.y; vec3 l = lights(vW, vec3(0.), true); float near = max(l.r, max(l.g, l.b));
    float k = b * mix(.72, .5, uNight) + b * (near * .42 + w.a * .95) * mix(.25, 1., uNight) + tip * 1.2 + uGlow + uGlory * .5; vec3 c = uStroke * uTint; c = mix(c, c * .4 + (l + w.rgb) * .8, min(.45, (near + w.a) * .5) * uNight);
    o = vec4(mix(mix(uPaper, c, .5), c, clamp(k * 1.5, 0., 1.)) * mix(1., clamp(k, .5, 1.5), uNight), clamp(k - .62, 0., 1.) * .62 * uNight); return; }
  // colour is laid in after the drawing, like a wash that spreads
  float wash = clamp((age - .55) / 1., 0., 1.) * 1.25 - uGone * 1.35, spread = noise(vW.xz * 5. + vW.y * 3.7) * .7 + noise(vW.xz * 17. - vW.y * 13.) * .3; if (spread > wash) discard; float edge = smoothstep(.07, 0., wash - spread) * step(wash, 1.05);
  vec3 n = normalize(vN); if (dot(n, uEye) < 0.) n = -n; vec3 col; float emit = 0.; vec3 l = lights(vW + n * .05, n, false) * uLit; float grain = noise(vW.xz * 26. + vW.y * 19.) * .6 + noise(vW.xy * 61. + vW.z * 37.) * .4;
  float side = dot(n, normalize(vec3(-.55, .5, .8))), tone = .5 + .62 * max(side, 0.); tone = mix(tone, floor(tone * 5. + grain * .8) / 5., .45);          // a few flat tones, as if painted
  if (vM == 0 || vM == 7) { // pipes: one mineral above, another below. A struck key sends its light down them
    vec2 g = floor(vW.xz + .5); float d = max(0., high(g) - vW.y); vec4 t = texelFetch(uTrail, ivec2(g) + 2, 0), b = texelFetch(uBeat, ivec2(g) + 2, 0); float since = (1. - b.a) * 3., run = b.a > 0. ? exp(-pow((d - since * 3.4) * 1.9, 2.)) * exp(-since * .7) + .5 * exp(-since * 2.6) : 0.;
    col = mix(uBody[0], uBody[1], smoothstep(.1, 2.1, d + (grain - .5) * .5)) * vC * tone * (.86 + .28 * grain); col *= mix(1., .55 + .45 * exp(-d * .5), uNight); col += col * l * 1.7 + l * .1; col += b.rgb * run * .5; emit += run * .3 * max(b.r, max(b.g, b.b)) + .04 * l.r;
    col = mix(col, col * 1.5 + w.rgb * .16, min(1., w.a));
    if (vM == 7) { float k = .1 + .5 * t.a + 1.5 * run + w.a * .8 + uGlory; vec3 c = mix(vec3(1., .74, .36), max(t.rgb, b.rgb), .6 * max(t.a, step(.01, b.a))); col = mix(uBody[1] * .28, c, clamp(k, 0., 1.)); emit = clamp(k, 0., 1.2) * .55; } }
  else if (vM == 1) { // a key. Whoever has walked over it leaves gold leaf in their own colour
    col = uTop * vC * (n.y > .5 ? mix(1., .66, uNight) : .42 * tone + .1) * (.9 + .2 * grain); col *= open(vW, n); col += col * l * 1.25 + l * .13;
    vec2 g = floor(vW.xz + .5), q = vW.xz - g; vec4 t = texelFetch(uTrail, ivec2(g) + 2, 0), b = texelFetch(uBeat, ivec2(g) + 2, 0); float r = max(abs(q.x), abs(q.y)) + (noise(vW.xz * 8. + g) - .5) * .2 + (noise(vW.xz * 23.) - .5) * .08, leaf = smoothstep(0., .035, t.a * .5 - r) * step(.02, t.a);
    vec3 gold = mix(vec3(.98, .77, .4), t.rgb, .58) * (.74 + .3 * noise(vW.xz * 11. + g * 3.) + .16 * grain); if (n.y > .5) { col = mix(col, gold * (mix(.86, .62, uNight) + .5 * max(l.r, max(l.g, l.b))), leaf * .84); emit += leaf * .13 * uNight; } else col = mix(col, gold * .5, leaf * .5);
    float since = (1. - b.a) * 3., hit = b.a > 0. ? exp(-since * 2.4) : 0.; col += b.rgb * hit * .4; emit += hit * .25 * max(b.r, max(b.g, b.b)); col = mix(col, col * 1.22 + w.rgb * .2, min(1., w.a)); emit += w.a * .1; }
  else if (vM == 2) { col = vC * uTint; emit = .5 + uGlow; }
  else if (vM == 3) { // five lines of water: across the key, and down over the edge
    vec2 g = floor(vW.xz + .5), q = vW.xz - g; bool fall = n.y < .5; float a = abs(n.z) > .5 || n.y > .5 ? q.x : q.y; if (n.y > .5 && high(g + vec2(1., 0.)) < -50. && high(g - vec2(1., 0.)) < -50.) a = q.y; float along = fall ? -vW.y * 2. : (a == q.x ? q.y : q.x) * 2.;
    float u = (a + .5) * 5. + (fall ? .06 : .16) * sin(along * 3. - uTime * 2.2 + a * 5.), k = abs(fract(u) - .5) * 2., wd = fwidth(u) * 2., line = smoothstep(.12 + wd, .12, k), run = .5 + .5 * sin(along * 5. - uTime * 5. + floor(u) * 1.9);
    vec3 deep = mix(uBody[1] * .5, uBody[0], .25); col = deep * (.7 + .3 * grain) + deep * l * 1.6; col = mix(col, uLine * (.6 + .5 * run) + l * .3, line * (.55 + .45 * run)); emit = line * (.12 + .3 * run) * uNight; col += w.rgb * .4; if (fall) { float f = smoothstep(3., .2, high(g) + .7 - vW.y); o = vec4(col, f * (line * .9 + .3)); if (o.a < .01) discard; return; } }
  else if (vM == 4) { vec2 q = vC.xy * 2. - 1.; float r = length(q), a = atan(q.y, q.x), pet = .5 + .5 * cos(a * 12. + sin(r * 8. - uTime * .7) * .9), ripple = .5 + .5 * sin(r * 26. - uTime * 2.4);
    col = mix(vec3(1., .95, .8), vec3(1., .68, .26), smoothstep(0., 1., r + pet * .22)) * (.8 + .16 * ripple * r) * (1. + .12 * uHome); emit = (.5 - .2 * r) * mix(.35, 1., uNight) + .08 * uHome; }
  else if (vM == 6) { float hi = pow(max(0., dot(n, normalize(vec3(-.25, .62, .75)))), 14.), crack = noise(vW.xy * 31. + vW.z * 23.); col = vec3(.95, .69, .27) * vC * uTint * (.34 + .72 * tone) * (.84 + .26 * crack) + vec3(1., .9, .62) * hi * .55; col *= mix(1., .8, uNight); col += col * l * .9; col = mix(col, col * 1.6 + w.rgb * .25, min(1., w.a * .8)); emit = hi * .16 + w.a * .16 + .05 * l.r; }
  else { col = vC * uTint * (.52 + .56 * tone) * (.9 + .18 * grain); float rim = 1. - dot(n, uEye); col += col * l * .5; col = mix(col, uLine, smoothstep(.62, .92, rim) * .55); emit = smoothstep(.62, .92, rim) * .1 * uNight; }
  col += vC * uTint * max(uGlow, 0.); emit += max(uGlow, 0.) * .5; col = mix(col, vec3(1., .8, .42), edge * .8); emit += edge * .5; col += uGlory * .12 * vec3(1., .8, .45); emit += uGlory * .08;
  float m = max(col.r, max(col.g, col.b)); if (m > .8) col *= (.8 + (m - .8) / (1. + (m - .8) * 2.4)) / m; o = vec4(col, min(1., emit) * uAlpha); if (uAlpha < 1.) o.a = uAlpha;
}`;
const BVS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.,-1.), vec2(3.,-1.), vec2(-1.,3.)); out vec2 u; void main(){ u = P[gl_VertexID] * .5 + .5; gl_Position = vec4(P[gl_VertexID], 0., 1.); }`;
// The paper. Its mountains follow the tune of the level, and each of the five ridges is a string that answers to its own notes.
const BFS = `#version 300 es
precision highp float; precision highp int; in vec2 u; out vec4 o; ${NOISE} ${RINGS}
uniform vec3 uPaper[3], uHill[2], uLine, uOrbC, uOrb; uniform vec2 uSize; uniform vec4 uQuiet; uniform float uTime, uNight, uGlory, uRidge[32]; uniform vec3 uPluck[5];
float tune(float x){ x = fract(x) * 32.; float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(uRidge[int(i)], uRidge[int(mod(i + 1., 32.))], f); }
void main(){ float m = min(uSize.x, uSize.y), aa = 1.3 / m; vec2 p = u * uSize / m; float tall = uSize.y / m, day = 1. - smoothstep(.3, .7, uNight); vec4 w = rings();
  vec3 c = u.y < .5 ? mix(uPaper[2], uPaper[1], smoothstep(0., .5, u.y)) : mix(uPaper[1], uPaper[0], smoothstep(.5, 1., u.y)); float e = 0.;
  // long fibres, and squares of leaf where the paper is gold
  vec2 fp = mat2(.82, .57, -.57, .82) * p + noise(p * 3.) * .12; float fib = noise(vec2(fp.x * 8., fp.y * 210.)) * .45 + noise(p * 240.) * .35 + noise(p * 6.) * .2; c *= 1. + (fib - .5) * mix(.17, .08, day);
  vec2 lf = p / .19 + vec2(floor(p.y / .19) * .31, 0.), li = floor(lf), lq = abs(fract(lf) - .5); c *= 1. + day * ((hash(li) - .5) * .075 - .07 * smoothstep(.488, .5, max(lq.x, lq.y)));
  // the moon is a gong: a disc of gold leaf with rings around it
  vec2 d = p - uOrb.xy * uSize / m; float r = length(d), R = uOrb.z; c += uOrbC * (.2 * exp(-r * 4.4) + .12 * exp(-r * 12.)) * mix(.55, 1., uNight); for (int i = 1; i < 6; i++) { float f = float(i), q = R * (1. + .2 * f + .055 * f * f) + .0022 * sin(uTime * 1.1 - f * .9), k = smoothstep(aa * 1.3, 0., abs(r - q)) * (.62 - .1 * f); c = mix(c, uLine, k * .75); e += k * .1; }
  vec2 oq = d / (R * .52) + 40.5, oi = floor(oq + vec2(hash(vec2(floor(oq.y), 3.)) * .6, 0.)); vec2 os = abs(fract(oq + vec2(hash(vec2(floor(oq.y), 3.)) * .6, 0.)) - .5); float disc = smoothstep(R + aa, R - aa, r); c = mix(c, uOrbC * (mix(1., .9, uNight) + .06 * hash(oi) - .05 * smoothstep(.46, .5, max(os.x, os.y)) + .07 * (noise(d * 90.) - .5)), disc); e = max(e, disc * .09 * uNight);
  // flecks of gold in the paper. They catch the light of every sound that passes
  vec2 qt = max(uQuiet.xy - u, u - uQuiet.zw); float loud = smoothstep(0., .03, max(qt.x, qt.y));      // none of them among the words
  for (int k = 0; k < 2; k++) { float s = k == 0 ? 15. : 34.; vec2 g = p * s + float(k) * 7.3, i = floor(g); float h = hash(i + float(k) * 5.); if (h < (k == 0 ? .9 : .84)) continue; vec2 q = fract(g) - .5 - (vec2(hash(i + 3.1), hash(i + 7.7)) - .5) * .6; float a = hash(i + 1.7) * 6.28, z = .03 + .1 * pow(hash(i + 9.), 2.5); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.x += q.y * (hash(i + 4.) - .5);
    float f = smoothstep(z + aa * s, z - aa * s, max(abs(q.x), abs(q.y) * (1. + hash(i + 2.)))) * (1. - disc) * loud, tw = pow(.5 + .5 * sin(uTime * (.4 + h) + h * 70.), 6.), b = .2 + .4 * tw + w.a * 2.4 + uGlory * .9; c = mix(c, mix(uLine, uLine + w.rgb * .5, uNight), f * min(1., b)); e += f * min(1.4, b - .15) * .4 * uNight; }
  // five ridges, five strings
  for (int i = 0; i < 5; i++) { float f = float(i), x = p.x + f * 1.37, y0 = (.5 - .076 * f) * tall, y = y0 + tune(p.x * (.2 + .035 * f) + f * .29 + uTime * .0012 * (f + 1.)) * (.19 - .012 * f) + (noise(vec2(x * 3.7, f)) - .5) * .075 + (noise(vec2(x * 13., f + 9.)) - .5) * .02;
    vec3 pl = uPluck[i]; float hum = pl.z * exp(-pl.y * 1.7), wide = exp(-pow((p.x - pl.x) * 1.5, 2.)); y += hum * wide * sin(pl.y * 38.) * cos((p.x - pl.x) * 15.) * .028;
    float q = y - p.y, on = smoothstep(-aa, aa, q); if (q < -.02) continue; float mist = smoothstep(.27, .0, q), g = pow(max(q, 0.) / .017, .74); vec3 hill = mix(uHill[1], uHill[0], exp(-q * 9.)) * (.8 + .3 * noise(vec2(x * 40., p.y * 40.)));
    c = mix(c, mix(c, hill, .3 + .1 * f), on * mist); float echo = smoothstep(.13, .0, abs(fract(g) - .5) / max(1., fwidth(g) * 6.)) * exp(-q * 15.) * on * step(.6, g), line = smoothstep(aa * (1.7 + hum * 2.), aa * .3, abs(q)), b = (.3 + .07 * f + hum * wide * 1.5 + w.a * .8 + uGlory * .5);
    c = mix(c, uLine, min(1., line * b + echo * b * .38)); e += (line * max(0., b - .3) * .7 + echo * hum * wide * .3) * uNight; }
  c += (w.rgb * .085 + uLine * uGlory * .05) * mix(.4, 1., uNight); e += w.a * .05 * uNight; o = vec4(c, min(1., e)); }`;
// every small light is a square facing you: 0 a glow, 1 a round lantern, 2 a fleck of gold leaf, 3 light that falls out of a pipe
const GVS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in float k; uniform mat4 uView; uniform vec2 uPt; out vec2 u; out vec4 c; flat out int kind; flat out float seed;
void main(){ u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; c = b; kind = int(k + .5); seed = fract(a.w * 91.7) * 6.28; gl_Position = uView * vec4(a.xyz, 1.) + vec4(u * a.w * uPt, -.02, 0.); }`;
const GFS = `#version 300 es
precision highp float; in vec2 u; in vec4 c; flat in int kind; flat in float seed; out vec4 o; void main(){ float r = length(u), a, e = 0.;
  if (kind == 0) a = pow(max(0., 1. - r), 2.4);
  else if (kind == 1) { float q = length(u * vec2(1., 1.12)) / .5, rib = .82 + .18 * cos(asin(clamp(u.x / .5, -1., 1.)) * 7.); a = smoothstep(1., .9, q) * (.35 + .75 * (1. - q)) * rib + smoothstep(.09, .0, abs(q - 1.)) * .9 + .2 * pow(max(0., 1. - r), 2.); e = a * .45; }
  else if (kind == 2) { vec2 q = mat2(cos(seed), -sin(seed), sin(seed), cos(seed)) * u; q.x += q.y * .4; a = smoothstep(.42, .3, max(abs(q.x), abs(q.y) * 1.4)) + .3 * pow(max(0., 1. - r), 3.); e = a * .5; }
  else { a = exp(-u.x * u.x * 26. / (1. + (1. - u.y) * 1.2)) * smoothstep(-1., .7, u.y) * smoothstep(1., .86, u.y); e = a * .2; }
  o = vec4(c.rgb * a * c.a, e * c.a); }`;
// silk that trails behind everyone who walks
const RVS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 q; uniform mat4 uView; out vec4 c; void main(){ c = q; gl_Position = uView * vec4(p, 1.); }`;
const RFS = `#version 300 es
precision highp float; in vec4 c; uniform vec3 uC[5]; uniform float uNight; out vec4 o; void main(){ float s = abs(c.x), k = c.y; vec3 t = uC[int(c.z + .5)]; float body = .26 + .16 * cos(c.x * 5.), thread = smoothstep(.2, .0, abs(s - .84)); vec3 col = mix(t * t * .5 + t * .5, vec3(1., .8, .45), thread * .5) * (body + thread * .5); o = vec4(col * k * mix(.75, 1., uNight), k * mix(.8, .16, uNight)); }`;
const DOWN = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uT; uniform vec2 uStep; uniform int uFirst; vec4 s(vec2 d){ vec4 c = texture(uT, u + d * uStep); return uFirst == 1 ? vec4(c.rgb * c.a, 1.) : c; }
void main(){ o = s(vec2(0.)) * .2 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .075; }`;
const UP = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uT; uniform vec2 uStep; uniform float uK; vec4 s(float x, float y){ return texture(uT, u + vec2(x, y) * uStep); }
void main(){ o = (s(0., 0.) * 4. + (s(1., 0.) + s(-1., 0.) + s(0., 1.) + s(0., -1.)) * 2. + s(1., 1.) + s(-1., 1.) + s(1., -1.) + s(-1., -1.)) / 16. * uK; }`;
const LAST = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uT, uB; uniform float uBloom, uEdge; ${NOISE}
void main(){ vec3 c = texture(uT, u).rgb + texture(uB, u).rgb * uBloom; vec2 d = (u - .5) * vec2(1., .92); c *= 1. - uEdge * smoothstep(.3, .8, length(d)); c = mix(c, c * c * (3. - 2. * c), .12); c += (hash(gl_FragCoord.xy) - .5) / 200.; o = vec4(c, 1.); }`;

/* ---------- plumbing ---------- */
let cv, gl, P = {}, mesh = {}, tex = {}, target = null, inst, silk, W = 0, H = 0, dpr = 1, lost = false, grade = 0, slow = 0;
let L, Ht = {}, look = LOOK[0], here = null, from = null, born = -99, clock = 0, sink = null, box = { top: 120, bottom: 200 }, words = { left: 0, right: 0, top: 0, bottom: 0 }, calm = false, cam = null, press = {}, face = [], swing = [], rings = [], sent = [], bits = [], lastStep = {}, beats = {}, pluck = [], glory = 0, tuneLine = new Float32Array(32);
const trailPx = new Uint8Array(16 * 16 * 4), beatPx = new Uint8Array(16 * 16 * 4), sprites = new Float32Array(900 * 9), strip = new Float32Array(60000); let count = 0, woven = 0;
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
  P = { main: program(VS, FS, 'uView uModel uTime uWide uBuzz uLate uPx uTop uBody uLine uStroke uTint uEye uPaper uLampP uLampC uTrail uBeat uHigh uAge uGone uGlow uLit uAlpha uNight uGlory uHome uFlat uRing uRingC uUnit'),
    back: program(BVS, BFS, 'uPaper uHill uLine uOrbC uOrb uSize uTime uNight uGlory uRidge uPluck uQuiet uRing uRingC uUnit'), glow: program(GVS, GFS, 'uView uPt'), silk: program(RVS, RFS, 'uView uC uNight'), down: program(BVS, DOWN, 'uT uStep uFirst'), up: program(BVS, UP, 'uT uStep uK'), last: program(BVS, LAST, 'uT uB uBloom uEdge') };
  tex = { trail: picture(16, 16, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST), beat: picture(16, 16, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST), high: picture(24, 24, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST) };
  inst = { vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(inst.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); gl.bufferData(gl.ARRAY_BUFFER, sprites.byteLength, gl.DYNAMIC_DRAW); [[0, 4, 0], [1, 4, 16], [2, 1, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(i, 1) });
  silk = { vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(silk.vao); gl.bindBuffer(gl.ARRAY_BUFFER, silk.b); gl.bufferData(gl.ARRAY_BUFFER, strip.byteLength, gl.DYNAMIC_DRAW); [[0, 3, 0], [1, 4, 12]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o) }); gl.bindVertexArray(null);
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
// a band of silk in the plane that faces you; it sways more toward its ends
const band = (s, pts, w, sway) => { const n = pts.length - 1, side = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l] }; const at = (i, e) => { const [x, y] = side(i), k = w(i / n) * e; return [pts[i][0] + x * k, pts[i][1] + y * k, pts[i][2] || 0] }, m = i => M.SILK + sway(i / n);
  for (let i = 0; i < n; i++) for (const [j, e] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) s.dot(at(j, e), [0, 0, 1], m(j)) };
const THINGS = {
  // someone in a long robe, with their hair tied up
  robe: s => { s.paint([1, 1, 1], M.PAINT).lathe(0, 0, 0, [[0, .01], [.17, .01], [.178, .035], [.142, .17], [.108, .32], [.092, .44], [.098, .5], [.066, .56], [.035, .585]], 24, true); for (const q of [-1, 1]) s.sweep([[q * .07, .51, .0], [q * .125, .44, .03], [q * .135, .36, .09], [q * .1, .31, .15]], t => .036 + .034 * t, 9); s.ring((u, v) => [u, .04, v], .181, 1, 1.2, 26).ring((u, v) => [u, .075, v], .173, .6, .8, 26) },
  sash: s => { s.paint([1, 1, 1], M.PAINT).lathe(0, 0, 0, [[.1, .37], [.112, .385], [.106, .43], [.095, .44]], 20, true) },
  head: s => { s.paint('#ffeacb', M.PAINT).ball(0, .672, .012, .092, 18); s.paint('#231631', M.PAINT).ball(-.033, .678, .099, .012, 7, 1.5).ball(.033, .678, .099, .012, 7, 1.5); s.lathe(0, .672, -.012, [[.098, .012], [.1, .045], [.076, .083], [.03, .102], [0, .104]], 20, true).ball(0, .712, -.05, .083, 16).ball(0, .815, -.022, .047, 14); s.line([[-.075, .8, -.02], [.075, .822, -.02]], 1.4, 1.6) },
  // the silk that floats around them, over the head from hand to hand
  arc: s => { const p = []; for (let i = 0; i <= 44; i++) { const t = i / 22 - 1, a = Math.PI / 2 - t * 2.25, e = Math.max(0, Math.abs(t) - .72) / .28; p.push([Math.cos(a) * .285 + Math.sign(t) * e * e * .16, .7 + Math.sin(a) * .3 - e * .1 + e * e * .13, -.05]) } s.paint([1, 1, 1], M.SILK); band(s, p, t => .021 * Math.pow(Math.sin(Math.PI * Math.min(.97, Math.max(.03, t))), .4), t => .02 + .28 * Math.pow(Math.abs(t * 2 - 1), 3)) },
  lantern: s => { s.line([[0, 0, 0], [0, -.05, 0]], .7, 1).paint([1, 1, 1], M.LIGHT).ball(0, -.105, 0, .058, 14, .9); s.ring((u, v) => [u, -.055, v], .026, 1, 1.4, 10).ring((u, v) => [u, -.155, v], .026, 1, 1.4, 10) },
  mark: s => { s.line([[0, 1.24, 0], [.045, 1.17, 0], [0, 1.1, 0], [-.045, 1.17, 0], [0, 1.24, 0]], 1.3, 1.8) },
  string: s => { s.line([...Array(13)].map((_, i) => [0, i / 12, 0]), 1, 1) },
  // a drum
  plate: s => { s.paint([1, 1, 1], M.PAINT).lathe(0, 0, 0, [[.36, 0], [.38, .03], [.36, .075], [.32, .088], [0, .088]], 40); const f = (u, v) => [u, .092, v]; s.ring(f, .33, 1.3, 1.3, 44).ring(f, .27, .6, .8, 40).ring((u, v) => [u, .004, v], .385, .9, .9, 44) },
  bell: s => { s.paint([1, 1, 1], M.GOLD).lathe(0, 0, 0, [[0, 0], [.05, 0], [.062, -.02], [.085, -.1], [.106, -.2], [.135, -.27], [.14, -.285], [.112, -.285], [0, -.18]], 24); s.lathe(0, 0, 0, [[.012, 0], [.03, .03], [.03, .055], [0, .08]], 10); for (const [h, r] of [[-.05, .072], [-.13, .095], [-.215, .117]]) s.ring((u, v) => [u, h, v], r + .004, .8, 1.1, 26); s.ball(0, -.3, 0, .028, 10) },
  note: s => { s.paint([1, 1, 1], M.GOLD).ball(-.055, 0, 0, .085, 16, .76).sweep([[.022, .01, 0], [.024, .2, 0], [.026, .38, 0]], () => .014, 7).sweep([[.026, .38, 0], [.06, .3, 0], [.13, .25, 0], [.15, .17, 0], [.13, .11, 0]], t => .03 * (1 - t) + .006, 7) },
  disc: s => { s.paint([0, 0, 0]); s.lathe(0, 0, 0, [[.21, 0], [0, .001]], 24) }
};
for (const k of 'abce') THINGS['sign_' + k] = s => s.paint([1, 1, 1], M.LIGHT).sign(k, (u, v) => [u * .14, 0, -v * .14]);
for (const k of 'abce') THINGS['mark_' + k] = s => s.paint([1, 1, 1], M.LIGHT).sign(k, (u, v) => [u * .125, v * .125 / .8, 0], [0, 0, 1]);

/* ---------- a new place ---------- */
function build() {
  frame(); if (here) { free(here.world); free(here.air) } const w = G.WORLD.build(L, Ht, look, cam); here = { ...w, world: upload(w.shape), air: upload(w.air), size: w.shape.v.length / SIZE, tall: cam.tall, of: L }; delete here.shape; frame(); press = {}; swing = []; rings = []; bits = []; lastStep = {}; beats = {}; pluck = [];
  gl.bindTexture(gl.TEXTURE_2D, tex.high); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 24, 24, 0, gl.RED, gl.FLOAT, w.high);
  // the mountains are the tune of this level, once around
  const t = G.MUSIC.tune(L.tune), at = b => { const n = t.notes.filter(n => n.b <= b).pop(); return n ? n.n : t.notes[0].n }, v = [...Array(32)].map((_, i) => at(i / 32 * t.len)), lo = Math.min(...v), hi = Math.max(...v), s = v.map(n => (n - lo) / Math.max(1, hi - lo)); tuneLine = new Float32Array(s.map((q, i) => (s[(i + 31) % 32] + q * 2 + s[(i + 1) % 32]) / 4));
}

/* ---------- how it lies on the screen ---------- */
// Fit the path, the door and everyone on it between the title and the controls.
function frame() {
  const b = G.WORLD.view(H > W * 1.1), pts = []; for (const k in Ht) { const [x, z] = k.split(',').map(Number), c = tile(L, x, z); for (const a of [-.5, .5]) for (const e of [-.5, .5]) pts.push([x + a, Ht[k], z + e]); pts.push([x, Ht[k] + (R.isGate(c) ? 2.05 : c === '*' ? 1.55 : 1.15), z], [x + .3, Ht[k] - 1.05, z + .4]) }
  if (here && here.of === L) { if (here.doorway) { const [x, z] = here.doorway.cell; pts.push([x - .8, here.doorway.y + 1, z], [x + .8, here.doorway.y + 1, z], [x, here.doorway.y + 1.75, z]) } if (here.porch) pts.push([here.porch[0], Ht[R.start(L)] + 1.6, here.porch[1]], [here.porch[0] - .5, Ht[R.start(L)], here.porch[1]]) }
  if (L.free) pts.push([0, 2.3, 0]);
  const a = pts.map(p => dot(p, b.r)), c = pts.map(p => dot(p, b.u)), x0 = Math.min(...a), x1 = Math.max(...a), y0 = Math.min(...c), y1 = Math.max(...c), high = Math.max(80, H - box.top - box.bottom), left = box.left || 0, wide = W - (box.right || 0) - left, size = Math.min((wide - 26) / (x1 - x0), high / (y1 - y0), 112);
  const X = (x0 + x1) / 2, Y = (y0 + y1) / 2, mid = [X * b.right[0], X * b.right[1] + Y * b.up[1], 0]; cam = { ...b, mid, size, x0, x1, y1, cx: left + wide / 2, cy: box.top + high / 2 };
}
function sheet(lift) { const s = cam.size, sx = 2 * s / W, sy = 2 * s / H, { r, u, v } = cam, m = [cam.mid[0], cam.mid[1] - lift, cam.mid[2]];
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
const sharp = () => { const d = window.devicePixelRatio || 1; return grade ? Math.min(d, grade > 1 ? 1 : 1.5) : Math.max(1.5, Math.min(2, d)) };
function resize(b) { if (b) box = b; dpr = sharp(); W = cv.clientWidth || 1; H = cv.clientHeight || 1; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } if (L) { frame(); if (here && here.of === L && here.tall !== cam.tall && !lost) build() } }
function level(l, quick) { L = l; from = here ? look : null; look = l.look || LOOK[G.LEVELS.indexOf(l)]; Ht = R.heights(l); face = []; sink = null; glory = 0; born = calm ? clock - 9 : clock - (quick ? 1.1 : 0); if (!lost) build(); return { ...look, sky: look.paper } }
// Before the next level is painted, this one turns to gold dust
const leave = () => { if (calm) return Promise.resolve(); sink = clock; return new Promise(r => setTimeout(r, 760)) };
// Lanterns, one for each of you
function release(list, spread = 1) { list.forEach((c, i) => { const x = Math.random() * 2 - 1, s = .7 + Math.random() * .6; sent.push({ t: clock + i * .28 * spread + Math.random() * .2, x, y: Math.random(), s, w: Math.random() * 6, c: lamp[c % 5], near: s > 1 && (list.length < 30 || Math.abs(x) > .5) }) }); if (sent.length > 160) sent.splice(0, sent.length - 160); glory = 1 }
// A note sounds: the ridge it belongs to starts to tremble. High notes live in the far mountains.
function strike(n, g, late = 0) { if (calm) return; const i = clamp(Math.floor((92 - n) / 12), 0, 4); pluck = pluck.filter(q => clock - q.t < 3 || q.t > clock); if (pluck.length < 60) pluck.push({ i, t: clock + late, a: Math.min(1, .25 + g * 1.5), x: ((n * 7 + i * 5) % 23 + .5) / 23 }) }

/* ---------- where everybody is ---------- */
const surface = (x, z) => { const p = [Math.round(x), Math.round(z)], h = Ht[p], f = L.st && R.FALL[L.st[p]]; return h === undefined ? null : f ? h - ((x - p[0]) * f[0] + (z - p[1]) * f[1] + .5) : h };
function stand(p, q, f, late) { // between two tiles; during a performance the step lands exactly on its note
  const k = late ? clamp((f - .42) / .58) : f, e = k * k * (3 - 2 * k), x = p[0] + (q[0] - p[0]) * e, z = p[1] + (q[1] - p[1]) * e, a = surface(...p), b = surface(...q), moving = !same(p, q) && k > 0 && k < 1, jump = moving && Math.abs(a - b) > .9; const y = jump ? a + (b - a) * e * e : surface(x, z) ?? a + (b - a) * e;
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
const ID = mat(0, 0, 0), light = (x, y, z, size, c, a, kind = 0) => { if (count < 900 && a > .003) sprites.set([x, y, z, size, c[0], c[1], c[2], a, kind], count++ * 9) };
const around = (a, b, d) => [0, 1, 2].map(j => cam.mid[j] + cam.right[j] * a + cam.up[j] * b - cam.v[j] * d);
// The colours of a level as numbers, so that one can turn into another
const known = new Map(), tones = l => { if (!known.has(l)) known.set(l, { paper: l.paper.map(hex).flat(), top: hex(l.top), body: l.body.map(hex).flat(), hill: l.hill.map(hex).flat(), line: hex(l.line), orbC: hex(l.orb[0]), orb: l.orb.slice(1), night: [l.night] }); return known.get(l) };
const blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : Object.fromEntries(Object.keys(a).map(k => [k, mix(a[k], b[k], t)]));
// The moon keeps clear of the words: below them on a tall screen, beside them on a flat one
const moonAt = ([x, y, r]) => { const k = r * (W < H ? 1.2 : 1); if (here.doorway) { const q = project(...here.doorway.mid), m = Math.min(W, H), far = X => Math.hypot(X * W - q[0], (1 - y) * H - q[1]) - (k + .08) * m; if (far(x) < here.doorway.r * 1.7 * cam.size && far(1 - x) > far(x)) x = 1 - x } return W < H ? [x, Math.min(y, 1 - (box.top + 10) / H - k * 1.5 * W / H), k] : [box.right && x < .5 ? .5 : x, y, k] };

function ring(p, c, a) { rings.unshift({ p, c, a, t: clock }); rings.length = Math.min(rings.length, 8) }
// a key is struck: a ring, light down the pipes, and a little gold dust
function struck(p, c, a = 1) { const y = Ht[p] ?? 0; ring([p[0], y, p[1]], c, a); beats[p] = { t: clock, c: c.map(v => v * Math.min(1, a + .25)) }; for (let i = 0; i < 6; i++) bits.push({ t: clock + i * .03, long: 1.7, a: [p[0] + (Math.random() - .5) * .6, y + .05, p[1] + (Math.random() - .5) * .6], b: [p[0] + (Math.random() - .5) * 1.3, y + .7 + Math.random() * 1.1, p[1] + (Math.random() - .5) * .8], c: mix(c, [1, .8, .4], .6), r: Math.random() - .5, s: .05 + Math.random() * .05, soft: 1 }); if (bits.length > 260) bits.splice(0, bits.length - 260) }

// the ribbon of one walker: where they were over the last beats, a little above the ground, thinner toward its end
function weave(f, y0, long, k) {
  const n = 34, pts = []; for (let i = 0; i <= n; i++) { const s = i / n * long; let x = 0, y = 0, z = 0; for (const d of [-.24, -.12, 0, .12, .24]) { const q = f.trail(Math.max(0, s + d * Math.min(1, s * 3))); x += q.x / 5; y += q.y / 5; z += q.z / 5 } const e = i / n, wave = Math.sin(s * 3.1 - clock * 2.6 + f.i * 2) * .075 * Math.min(1, s * 1.4); pts.push([x + (f.x - x) * Math.max(0, 1 - s * 4), y + y0 - e * .12 + wave, z + (f.z - z) * Math.max(0, 1 - s * 4), e]) }
  const scr = pts.map(p => [dot(p, cam.r), dot(p, cam.u)]), edge = i => { const a = scr[Math.max(0, i - 1)], b = scr[Math.min(n, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return l < .012 ? null : [-y / l, x / l] };
  let last = [0, 1]; const row = pts.map((p, i) => { const e = edge(i); if (e) last = e; const w = .085 * Math.pow(1 - p[3], .6) * (.8 + .3 * Math.sin(i * .5 - clock * 2)) * (e ? 1 : 0), X = last[0] * w, Y = last[1] * w, o = [cam.right[0] * X, cam.right[1] * X + cam.up[1] * Y, 0]; return [p, o, (1 - p[3]) * k] });
  for (let i = 0; i < n; i++) for (const [j, e] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) { const [p, o, a] = row[j]; if (woven * 7 + 7 > strip.length) return; strip.set([p[0] + o[0] * e, p[1] + o[1] * e, p[2], e, a, f.i, 0], woven++ * 7) }
}

function draw(o) {
  if (lost || !L || !here) return; clock = o.t; pace(o.dt); targets(); const age = Math.max(0, clock - born), gone = sink === null ? 0 : clamp((clock - sink) / .72), ease = calm ? 1 : clamp(age / 1.5), show = clamp(age - .6) * (1 - gone), still = calm ? 0 : clock, E = o.E || [], vt = o.vt, whole = E.filter(Boolean), now = Math.floor(vt + (o.late ? .02 : .4)), w = cv.width, h = cv.height, V = sheet(0), quick = calm ? 1 : Math.min(1, o.dt * 12);
  const gild = (o.gild || 0) * 2, c0 = blend(blend(blend(from ? tones(from) : tones(look), tones(look), ease * ease * (3 - 2 * ease)), tones(LOOK[8]), clamp(gild)), tones(LOOK[11]), clamp(gild - 1)), night = c0.night[0], orb = o.gild ? mix(tones(look).orb, tones(LOOK[11]).orb, o.gild) : c0.orb, who = people(o), unit = cam.size * dpr, big = cam.tall ? 1.34 : 1.12; glory = Math.max(0, glory - o.dt * .42); count = woven = 0;

  /* everybody, and what they do to the place */
  const lights = new Float32Array(32), hues = new Float32Array(24); let n = 0; const shineOn = (x, y, z, c, a) => { if (n < 8 && a > 0) { lights.set([x, y, z, a], n * 4); hues.set(c, n * 3); n++ } };
  who.forEach(f => { const id = f.j ?? f.i; let d = f.want - (face[id] ?? f.want); d = Math.atan2(Math.sin(d), Math.cos(d)); face[id] = (face[id] ?? f.want) + d * (calm || o.dt > .2 ? 1 : Math.min(1, o.dt * 13)); f.turn = face[id];
    const s = swing[id] = swing[id] || { a: 0, v: 0, x: f.x, z: f.z }, step = calm ? 0 : clamp(Math.hypot(f.x - s.x, f.z - s.z) / Math.max(.008, o.dt), 0, 5); s.x = f.x; s.z = f.z; s.v += (-s.a * 60 - s.v * 3.2 + (step - (s.p || 0)) * 9) * Math.min(.03, o.dt); s.p = step; s.a = clamp(s.a + s.v * Math.min(.03, o.dt), -.7, .7);
    const shake = o.shake && f.live && !f.j ? Math.sin(o.shake * 18) * o.shake * .06 : 0, size = f.k * (f.live ? 1.04 : .98) * big; f.size = size; f.m = mat(f.x + shake, f.y, f.z - shake, f.turn, size, calm ? 0 : Math.sin(clock * 1.7 + f.i) * .012, f.go * .2); f.am = mat(f.x + shake - Math.sin(f.turn) * .03, f.y + (calm ? 0 : Math.sin(clock * 1.5 + f.i * 2) * .012), f.z - shake, 0, size, calm ? 0 : Math.sin(clock * 1.1 + f.i * 2) * .06 - s.a * .25); f.hook = move(f.m, .12, .34, .17); f.lm = mat(...f.hook, f.turn, size, 0, s.a * .8 + (calm ? 0 : Math.sin(clock * 1.9 + f.i * 2) * .05)); f.at = move(f.lm, 0, -.1, 0);
    const flick = calm ? 1 : 1 + .04 * Math.sin(clock * 9 + f.i * 4); f.b = (f.live ? 1.1 : .8) * flick * f.k * show; shineOn(f.at[0], f.at[1] + .25, f.at[2], lamp[f.i], f.b * (.35 + .65 * night)); light(...f.at, .52 * f.k, lamp[f.i], (.1 + .34 * night) * f.b); light(f.x, f.y + .74 * size, f.z - .1, .7 * size, lamp[f.i], .16 * f.b * night) });
  const door = here.doorway, homes = who.filter(f => f.home > .4).length; if (door && show > 0) { const [x, y, z] = door.mid; if (n > 7) n = 7; shineOn(x + (door.tile[0] - x) * .5, y, z + (door.tile[1] - z) * .5 + .1, [1, .8, .46], .8 * show * (.3 + .7 * night)); light(x, y, z, 1.7 * door.r / .5, [1, .76, .4], (.2 + .06 * homes) * show * night) }
  if (glory > .98 && door && !o.road && !calm) { ring(door.mid, [1, .85, .5], 2.2); glory = .97 }
  // every step is a sound
  if (!o.road) E.forEach((p, i) => { if (!p) return; const t = Math.min(now, p.length - 1), k = o.lap ? now + 1000 * o.lap : now; if (t > 0 && now < p.length && lastStep[i] !== k && lastStep[i] !== undefined && !same(p[t], p[t - 1]) && lastStep[i] < k && !calm) struck(p[t], lamp[i]); lastStep[i] = k }); else who.forEach(f => { const k = f.on + ''; if (lastStep[f.j] !== undefined && lastStep[f.j] !== k && !calm) struck(f.on, lamp[f.i], .32); lastStep[f.j] = k });
  const rip = new Float32Array(32), ripC = new Float32Array(24); rings.forEach((r, j) => { const a = clock - r.t; if (a > 4) return; const [x, y] = project(...r.p); rip.set([x * dpr, h - y * dpr, (.12 + a * 2.7 - a * a * .16) * unit, r.a * Math.exp(-a * 1.15) * Math.min(1, a * 12)], j * 4); ripC.set(mix(r.c, [1, .82, .45], .35), j * 3) });
  // the gold each walked key keeps: most of it just after the step, and gone again when time runs back
  trailPx.fill(0); beatPx.fill(0); const lit = {}, cell = c => ((c[1] + 2) * 16 + c[0] + 2) * 4, mark = (c, i, since) => { const j = cell(c), a = .8 + .2 * Math.exp(-since * 1.1), had = trailPx[j + 3] / 255, m = had ? .6 : 1; for (let q = 0; q < 3; q++) trailPx[j + q] = trailPx[j + q] * (1 - m) + lamp[i][q] * 255 * m; trailPx[j + 3] = Math.max(had, a * Math.min(1, since * 1.6 + .25)) * 255; lit[c] = i };
  if (o.road) { const far = Math.max(-1, ...who.map(f => track.findIndex(c => same(c, f.on)))); track.forEach((c, k) => { const f = who.find(f => same(f.on, c)); if (f || k < far || !o.once) mark(c, f ? f.i : k % 5, f ? 1 : 3) }) } else E.forEach((p, i) => { if (p) for (let t = 0; t <= Math.min(vt, p.length - 1); t++) if (!t || !same(p[t], p[t - 1])) mark(p[t], i, vt - t) });
  for (const k in beats) { const q = beats[k], a = clock - q.t; if (a > 2.9) { delete beats[k]; continue } const c = k.split(',').map(Number), j = cell(c); for (let i = 0; i < 3; i++) beatPx[j + i] = q.c[i] * 255; beatPx[j + 3] = (1 - a / 3) * 255; const m = here.mouths[k]; if (m && a > .3) light(m[0], m[1] - .75, m[2], .95, q.c, .75 * Math.exp(-Math.pow((a - .75) * 1.9, 2)) * (.3 + .7 * night), 3) }

  /* what is where */
  const list = [], put = (k, m, tint = [1, 1, 1], g = 0, { own = 1, line = c0.line, buzz = 0, late = 1 } = {}) => list.push([k === 'world' ? here.world : mesh[k], m, tint, g, own, line, buzz, late]), glowing = .06 + .1 * night; put('world', ID, [1, 1, 1], 0, { late: 0 });
  const hum = rings.length ? Math.exp(-(clock - rings[0].t) * 1.6) : 0;
  for (const k in here.gates) { const g = here.gates[k], is = !o.road && R.opened(L, E, g.c, Math.max(0, Math.round(vt)), { pad: true }), was = g.open; g.open += ((is ? 1 : 0) - g.open) * quick * .7; const near = E.some(p => p && p === o.cur && Math.abs(p[p.length - 1][0] - g.x) + Math.abs(p[p.length - 1][1] - g.z) === 1), buzz = calm ? 0 : .12 * hum + (near ? (o.shake || 0) * 1.5 : 0) + Math.abs(g.open - was) * 14;
    // seven strings: taut across the way, or drawn aside like a curtain
    for (let q = 0; q < 7; q++) { const s = q - 3, x0 = s * .115, x1 = (s < 0 ? -1 : s > 0 ? 1 : q % 2 ? 1 : -1) * (.43 - Math.abs(3 - Math.abs(s)) * .014), x = x0 + (x1 - x0) * g.open, m = mat(g.x + Math.cos(g.turn) * x, g.y, g.z - Math.sin(g.turn) * x, g.turn), t = g.neck(x) - .02, c = sign[g.ks.length > 1 ? g.ks[s < 0 || (!s && Math.sin(clock * 3) < 0) ? 0 : 1] : g.ks[0]]; m[4] *= t; m[5] *= t; m[6] *= t; put('string', m, [1, 1, 1], (.55 + .4 * hum) * (1 - g.open * .7), { line: night > .5 ? mix(c, [1, .95, .8], .3) : c.map(v => v * .8), buzz }) }
    g.ks.forEach((q, i) => { const u = g.ks.length > 1 ? (i - .5) * .5 : 0, x = g.x + cam.right[0] * u, y = g.y + 1.74 + cam.right[1] * u, m = mat(x, y, g.z + .03); if (cam.tall) { m[1] = cam.right[1]; m[0] = cam.right[0] } put('mark_' + q, m, [1, .97, .9], 0); if (g.open > .05) light(x, y, g.z + .05, .95, sign[q], .5 * g.open) }) }
  for (const k in Ht) { const [x, z] = k.split(',').map(Number), c = tile(L, x, z), y = Ht[k];
    if (c && 'abc'.includes(c)) { const on = who.some(f => same(f.on, [x, z])), was = press[k] || 0; press[k] = was + ((on ? 1 : 0) - was) * quick; const q = press[k]; put('plate', mat(x, y - q * .05, z), sign[c], glowing + .3 * q, { buzz: 0 }); put('sign_' + c, mat(x, y + .096 - q * .05, z), [1, .97, .9], 0); if (q > .05) light(x, y + .1, z, 1.05, sign[c], .42 * q);
      if (was < .3 && q >= .3 && !calm) for (const j in here.gates) { const g = here.gates[j]; if (g.ks.includes(c)) for (let i = 0; i < 18; i++) bits.push({ t: clock + i * .035, long: .75, a: [x, y + .1, z], b: [g.x, g.y + 1.6, g.z], c: sign[c], r: Math.random() - .5, s: .13 }) } }    // a thread of light runs from the drum to its harps
    if (c === '*') { const hit = E.some(p => p && now > 0 && now < p.length && same(p[now], [x, z]) && !same(p[now - 1], [x, z])); press[k] = Math.max(hit ? 1 : 0, (press[k] || 0) - o.dt * .8); if (hit && lastStep['b' + k] !== now) { if (!calm) ring([x, y + 1.1, z], [1, .85, .45], 1.5) } lastStep['b' + k] = hit ? now : -1; put('bell', mat(x, y + 1.24, z - .3, 0, 1.25, calm ? 0 : Math.sin(clock * 11) * .42 * press[k]), [1, 1, 1], .05 + .5 * press[k]); if (press[k] > .03) light(x, y + 1, z - .3, 1.6, [1, .85, .45], .7 * press[k]) }
    if (c === 'n' && !R.golden(L, whole, now)) { put('note', mat(x, y + .3 + (calm ? 0 : Math.sin(clock * 2.2) * .05), z, calm ? 0 : Math.sin(clock * .9) * .6, 1.05), [1.1, 1.1, 1.1], .16); light(x, y + .42, z, .85, [1, .8, .35], .4 * (.3 + .7 * night)) } }
  const folk = who.filter(f => f.k > .03); folk.forEach(f => { const g = (f.live ? .1 : .05) * night, own = { own: .45, late: .9 }; put('robe', f.m, cloak[f.i], g, own); put('sash', f.m, mix(lamp[f.i], [1, 1, 1], .25), g, own); put('head', f.m, [1, 1, 1], .03, own); put('arc', f.am, lamp[f.i], .32 + .1 * night, own); put('lantern', f.lm, mix(lamp[f.i], [1, 1, 1], .5), 0, own); if (f.live && o.mark) put('mark', mat(f.x, f.y + (big - 1) * 1.1 + (calm ? 0 : Math.sin(clock * 3) * .025), f.z), [1, 1, 1], .6, own);
    if (!calm && show > .2) weave(f, .5 * f.size, o.road ? 2.4 : 4.4, f.k * (o.road ? .6 : f.live ? 1 : .72) * show) });

  /* the paper */
  const g = P.main, b = P.back, line = c0.line, share = s => { gl.uniform4fv(s.uRing, rip); gl.uniform3fv(s.uRingC, ripC); gl.uniform1f(s.uUnit, unit); gl.uniform1f(s.uNight, night); gl.uniform1f(s.uGlory, glory); gl.uniform1f(s.uTime, still); gl.uniform3fv(s.uLine, line) };
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
  const pl = new Float32Array(15); for (let i = 0; i < 5; i++) { const q = pluck.filter(q => q.i === i && q.t <= clock).pop(); if (q) pl.set([q.x * w / Math.min(w, h), clock - q.t, q.a], i * 3) }
  gl.useProgram(b.p); share(b); gl.uniform3fv(b.uPaper, c0.paper); gl.uniform3fv(b.uHill, c0.hill); gl.uniform2f(b.uSize, w, h); gl.uniform4f(b.uQuiet, words.left / W, 1 - words.bottom / H, words.right / W, 1 - words.top / H); gl.uniform3fv(b.uOrbC, c0.orbC); gl.uniform3fv(b.uOrb, moonAt(orb)); gl.uniform1fv(b.uRidge, tuneLine); gl.uniform3fv(b.uPluck, pl); gl.drawArrays(gl.TRIANGLES, 0, 3);

  /* the instrument, and everyone on it */
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.high); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.beat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, beatPx); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.trail); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, trailPx);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.useProgram(g.p); share(g); gl.uniform1i(g.uTrail, 0); gl.uniform1i(g.uHigh, 1); gl.uniform1i(g.uBeat, 2); gl.uniform1i(g.uFlat, 0); gl.uniform1f(g.uAlpha, 1); gl.uniformMatrix4fv(g.uView, false, V); gl.uniform2f(g.uPx, w / 2, h / 2); gl.uniform1f(g.uWide, dpr * clamp(cam.size / 60, .72, 1.35) * .66); gl.uniform3fv(g.uTop, c0.top); gl.uniform3fv(g.uBody, c0.body); gl.uniform3fv(g.uEye, cam.v); gl.uniform3fv(g.uPaper, c0.paper.slice(3, 6)); gl.uniform4fv(g.uLampP, lights); gl.uniform3fv(g.uLampC, hues); gl.uniform1f(g.uAge, calm ? 99 : age); gl.uniform1f(g.uGone, gone); gl.uniform1f(g.uHome, homes);
  const one = ([m, a, t, e, own, stroke, buzz, late]) => { gl.uniformMatrix4fv(g.uModel, false, a); gl.uniform3fv(g.uTint, t); gl.uniform1f(g.uGlow, e); gl.uniform1f(g.uLit, own); gl.uniform3fv(g.uStroke, stroke); gl.uniform1f(g.uBuzz, buzz); gl.uniform1f(g.uLate, late); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n) }; list.forEach(one);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); one([here.air, ID, [1, 1, 1], 0, 1, line, 0, 0]);
  gl.uniform1i(g.uFlat, 1); gl.uniform1f(g.uAlpha, .3); folk.forEach(f => { const y = surface(f.x, f.z); if (y !== null && !f.home && !f.wet) one([mesh.disc, mat(f.x, y + .006, f.z, 0, f.k * big), [.03, .02, .1], 0, 1, line, 0, 0]) });

  /* silk and small lights */
  gl.blendFunc(gl.ONE, night > .5 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); if (woven) { const s = P.silk; gl.useProgram(s.p); gl.uniformMatrix4fv(s.uView, false, V); gl.uniform3fv(s.uC, lamp.flat()); gl.uniform1f(s.uNight, night); gl.bindVertexArray(silk.vao); gl.bindBuffer(gl.ARRAY_BUFFER, silk.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, strip, 0, woven * 7); gl.drawArrays(gl.TRIANGLES, 0, woven) }
  if (door) { const [x, y, z] = door.mid, inn = who.filter(f => f.home > .4); inn.slice(0, 12).forEach((f, j, a) => { const t = -Math.PI / 2 + (j - (a.length - 1) / 2) * .62, r = door.r * 1.02, u = Math.cos(t) * r, v = Math.sin(t) * r; light(x + cam.right[0] * u, y + cam.right[1] * u + cam.up[1] * v, z + .05, .34, lamp[f.i], 1.3 * Math.min(1, (f.home - .4) * 2)) }) }
  bits = bits.filter(q => clock < q.t + q.long + .1); bits.forEach(q => { const k = clamp((clock - q.t) / q.long), e = q.soft ? 1 - Math.pow(1 - k, 2) : k * k * (3 - 2 * k), up = q.soft ? 0 : Math.sin(k * Math.PI) * 1.1; if (clock > q.t) light(q.a[0] + (q.b[0] - q.a[0]) * e + q.r * .22 * Math.sin(k * 4), q.a[1] + (q.b[1] - q.a[1]) * e + up, q.a[2] + (q.b[2] - q.a[2]) * e, q.s, q.c.map(v => v * v * .9), 1 * (q.soft ? 1 - k : Math.sin(k * Math.PI)), 2) });
  if (!calm) for (let i = 0; i < 18; i++) { const a = Math.sin(i * 91.7) * 6 + Math.sin(clock * .13 + i) * .8, y = ((i * .37 + clock * (.012 + .006 * (i % 3))) % 1) * 7 - 3.5, q = around(a, y, i % 3 ? -5 : 5), k = .3 + .7 * Math.pow(Math.max(0, Math.sin(clock * .7 + i * 2.1)), 4); light(...q, .045 + .03 * (i % 3), [1, .8, .42], k * .7 * show * (.4 + .6 * night) * Math.min(1, (3.5 - Math.abs(y)) * 1.5), 2) }
  sent = sent.filter(q => clock < q.t + 17); sent.forEach(q => { const t = clock - q.t; if (t < 0) return; const half = W / cam.size / 2, p = around(q.x * Math.min(half * .92, 7) + Math.sin(t * .6 + q.w) * .25, (cam.cy + box.bottom - H) / cam.size - .2 + q.y * 1.8 + t * .62 * (.8 + q.s * .3), q.near ? -9 : 8), a = Math.min(1, t) * Math.min(1, (17 - t) / 3), f = 1 + .08 * Math.sin(clock * 7 + q.w), hue = mix(q.c.map(v => v * v), [1, .62, .26], .35); light(...p, .36 * q.s, hue, .5 * a * f, 1); light(...p, 1.05 * q.s, hue, .2 * a * f * (.3 + night * .7)) });
  const s = P.glow; gl.useProgram(s.p); gl.uniformMatrix4fv(s.uView, false, V); gl.uniform2f(s.uPt, 2 * cam.size / W, 2 * cam.size / H); gl.bindVertexArray(inst.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sprites, 0, count * 9); gl.blendFunc(gl.ONE, gl.ONE); if (count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);

  /* the glow of the whole picture */
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.r); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); const { down, up, last } = P; let src = { t: target.t, w, h };
  gl.useProgram(down.p); gl.uniform1i(down.uT, 0); target.g.forEach((q, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(down.uStep, 1 / src.w, 1 / src.h); gl.uniform1i(down.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = q });
  gl.useProgram(up.p); gl.uniform1i(up.uT, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = target.g.length - 1; i > 0; i--) { const a = target.g[i], q = target.g[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(up.uStep, 1 / a.w, 1 / a.h); gl.uniform1f(up.uK, .72); gl.drawArrays(gl.TRIANGLES, 0, 3) } gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(last.p); gl.bindTexture(gl.TEXTURE_2D, target.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, target.g[0].t); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(last.uT, 0); gl.uniform1i(last.uB, 1); gl.uniform1f(last.uBloom, .3 + .5 * night); gl.uniform1f(last.uEdge, .1 + .24 * clamp(night)); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// If the pictures come too slowly, paint fewer dots.
function pace(dt) { if (document.hidden || dt <= 0 || clock - born < 2.5) { slow = 0; return } slow = Math.max(0, slow + (dt > .027 ? 1 : dt < .021 ? -1 : 0)); if (slow > 45 && grade < 2) { grade++; slow = 0; resize() } }
G.SCENE = { init, words: r => { words = r }, level, leave, release, resize, draw, project, spot, pick, way, strike, LAMP, SIGN, ROAD, grade: () => grade, height: p => Ht[p], look: () => look, size: () => here && here.size };
})(window);
