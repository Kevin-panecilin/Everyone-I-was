// The shaders. Everything is worked out as real amounts of light, much brighter than a screen can show, and only the last step
// brings it into range. That is why a note can glow without turning into a white spot.
(function (G) {
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float mist(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s; }`;
// The rings of sound, in points of the screen, so that they run on from the keys into the air without a seam
const RINGS = `
uniform vec4 uRing[8]; uniform vec3 uRingC[8]; uniform float uUnit;
vec4 rings(){ vec4 s = vec4(0.);
  for (int i = 0; i < 8; i++) { if (uRing[i].w <= .004) continue;
    float d = (length(gl_FragCoord.xy - uRing[i].xy) - uRing[i].z) / uUnit, k = uRing[i].w * (exp(-d * d * 60.) + (d < 0. ? .22 * exp(d * 1.8) : 0.));
    s += vec4(uRingC[i] * k, k); }
  return s; }`;

/* ---------- the instrument and everyone on it ---------- */
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec4 k;
uniform mat4 uView, uModel; uniform float uTime, uAge, uLate, uFloor, uBuzz; uniform bool uFlip;
out vec3 vW, vN, vC; out float vAo, vIn, vFloor; flat out int vM;
void main(){
  vec4 w = uModel * vec4(p, 1.); vN = mat3(uModel) * n; vC = c; vAo = k.w; vM = k.x > 13.5 ? 14 : int(k.x + .5);
  if (vM == 14) { float a = k.x - 14.; w.xyz += vec3(sin(uTime * 2.1 - a * 11. + w.x * 3.), cos(uTime * 1.7 - a * 9. + w.z * 3.) * .6, 0.) * a * .16; }
  if (uBuzz > 0.) w.x += sin(clamp(p.y, 0., 1.) * 3.14159) * sin(uTime * 83. + w.z * 40.) * uBuzz * .04;
  float t = clamp((uAge - k.y - uLate) / 1.1, 0., 1.), rest = 1. - t; vIn = t; w.y -= rest * rest * rest * .55;
  vFloor = uFloor > -50. ? uFloor : k.z; vW = w.xyz;
  if (uFlip) { if (vFloor < -50.) { gl_Position = vec4(2., 2., 2., 1.); return; } w.y = 2. * vFloor - w.y; }
  gl_Position = uView * w; }`;
const FS = HEAD + `
in vec3 vW, vN, vC; in float vAo, vIn, vFloor; flat in int vM; out vec4 o;
uniform vec3 uEye, uRight, uSun, uSunC, uAmb[2], uSky[3], uTop, uBody[2], uLine, uTint, uSign[4], uMid; uniform vec4 uLampP[8]; uniform vec3 uLampC[8];
uniform sampler2D uTrail, uBeat, uHigh, uBack, uMirror, uSoft; uniform sampler2DShadow uShade; uniform mat4 uSunM; uniform vec2 uSize, uFade;
uniform float uTime, uGone, uGlow, uNight, uGlory, uHome, uAlpha; uniform bool uFlip; uniform int uOwn;
${NOISE} ${RINGS}
float sq(float x){ return x * x; }
float high(vec2 p){ ivec2 g = ivec2(floor(p + .5)) + 6; return g.x < 0 || g.y < 0 || g.x > 23 || g.y > 23 ? -99. : texelFetch(uHigh, g, 0).r; }
// How much sky a point of a key can see past whatever stands on the keys around it
float open(vec3 p){ vec2 g = floor(p.xz + .5), l = p.xz - g; float s = 0.;
  for (int i = 0; i < 9; i++) { if (i == 4) continue; vec2 d = vec2(float(i % 3 - 1), float(i / 3 - 1)); float h = high(g + d) - p.y; if (h < .12) continue; vec2 e = abs(d) * (.5 - l * d); s = max(s, min(1., h * 1.2) * exp(-length(e) * 3.6)); }
  return 1. - .55 * s; }
const vec2 DISK[16] = vec2[16](vec2(.35,.1),vec2(-.1,.36),vec2(-.36,-.12),vec2(.12,-.35),vec2(.66,.3),vec2(.26,.68),vec2(-.3,.66),vec2(-.7,.24),vec2(-.66,-.32),vec2(-.24,-.69),vec2(.32,-.65),vec2(.7,-.22),vec2(.95,.05),vec2(-.05,.96),vec2(-.96,-.06),vec2(.06,-.97));
float shadow(vec3 p, vec3 n){ vec3 q = (uSunM * vec4(p + n * .025, 1.)).xyz * .5 + .5; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.;
  float s = 0.; for (int i = 0; i < 16; i++) s += texture(uShade, vec3(q.xy + DISK[i] * .0042, q.z - .0022)); return s / 16.; }
// The hall around the instrument: dark below, dusk above, a great soft lamp where the cymbal hangs, and two tall windows that draw the bright lines on round things
vec3 hall(vec3 d, float rough){ float s = rough * .8 + .06;
  vec3 c = mix(uSky[2], uSky[1], smoothstep(-.7 - s, .1 + s, d.y)); c = mix(c, uSky[0], smoothstep(-.05 - s, .8 + s, d.y));
  c += uSunC * smoothstep(mix(.9, .3, rough), mix(.985, 1.1, rough), dot(d, uSun)) * mix(1.5, .5, rough);
  vec2 h = normalize(d.xz + 1e-4), v = normalize(uEye.xz); float a = atan(h.x * v.y - h.y * v.x, dot(h, v)), w = s * .8;        // 0 toward you, positive to the right
  float left = smoothstep(.42 + w, .24 - w * .4, abs(a + 1.42)), thin = smoothstep(.17 + w, .06 - w * .1, abs(a - 1.85)), up = smoothstep(1., .3, abs(d.y));
  return c + (uSunC * .62 + .1 * uAmb[0]) * left * up * (1. - .45 * rough) + uSky[1] * 2.4 * thin * up; }
struct Lit { vec3 dif, spe; };
Lit light(vec3 p, vec3 n, vec3 v, float rough, float ao, float sh, float wrap){ Lit s; float nl = dot(n, uSun), a = max(sq(rough), .012);
  s.dif = mix(uAmb[1], uAmb[0], n.y * .5 + .5) * ao + uSunC * clamp((nl + wrap) / (1. + wrap), 0., 1.) * sh; vec3 h = normalize(uSun + v); float d = sq(max(dot(n, h), 0.)) * (a * a - 1.) + 1.; s.spe = uSunC * a * a / (d * d) * .25 * max(nl, 0.) * sh;
  for (int i = 0; i < 8; i++) { if (uLampP[i].w <= 0.) continue; vec3 e = uLampP[i].xyz - p; float r = length(e); if (r > 4.) continue; e /= max(r, .001); float k = uLampP[i].w * sq(clamp(1. - sq(sq(r / 4.)), 0., 1.)) / (.32 + r * r) * (i == uOwn ? .32 : 1.);        // nobody is dazzled by the light in their own hands
   
    float l = clamp((dot(n, e) + wrap) / (1. + wrap), 0., 1.); s.dif += uLampC[i] * k * l * mix(1., ao, .5); h = normalize(e + v); d = sq(max(dot(n, h), 0.)) * (a * a - 1.) + 1.; s.spe += uLampC[i] * k * min(3., a * a / (d * d) * .25) * l; }
  return s; }
vec3 polish(vec3 n, vec3 v, vec3 f0, float rough, float bend){ vec3 r = reflect(-v, n); r = normalize(r + vec3(vW.x - uMid.x, 0., vW.z - uMid.z) * bend); return hall(r, rough) * (f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - max(dot(n, v), 0.), 5.)); }
vec3 metal(vec3 n, vec3 v, vec3 tint, float rough, float ao, float sh){ vec3 f = vec3(1., .7, .34) * tint; Lit l = light(vW, n, v, rough, ao, sh, .2); float up = .5 + .5 * n.y, turn = .5 + .5 * dot(n, uRight) * -1.; return polish(n, v, f, rough, .05) * mix(.35, 1., ao) * mix(.65, 1., sh) + f * (l.spe + l.dif * .2 + (uSunC * .16 + .02) * (.25 + .75 * up * up) * (.5 + turn) * ao); }
float cover(float d, float aa){ return clamp(.5 - d / aa, 0., 1.); }
float star(vec2 q, float r){ q = abs(q); return (sqrt(q.x) + sqrt(q.y)) - sqrt(r); }
// The gold that is laid into the lacquer: a fine frame with hollow corners, and something in the middle
vec2 inlay(vec2 q, int kind, float aa){ vec2 a = abs(q); float d = max(max(a.x, a.y) - .4, .085 - length(a - .4)), e = max(max(a.x, a.y) - .372, .098 - length(a - .386)); float s = cover(abs(d) - .0065, aa) + .5 * cover(abs(e) - .0022, aa), fill = 0.;
  if (kind == 5) return vec2(0.);
  if (kind == 0) s += cover(star(q, .062) * .16, aa) + cover(abs(length(q) - .098) - .0022, aa) * .7;
  else if (kind == 1) { float r = length(q); s += cover(r - .022, aa); for (int i = 1; i < 5; i++) s += cover(abs(r - .062 * float(i) - .01) - (i == 4 ? .006 : .0028), aa); }
  else if (kind == 4) { float r = length(q), t = atan(q.y, q.x); s += cover(abs(r - .2) - .004, aa) + cover(abs(r - .17) - .002, aa); float k = 6.28318 / 12., f = mod(t + k * .5, k) - .5 * k; s += cover(length(vec2(r * cos(f) - .262, r * sin(f))) - (.013), aa) + cover(star(q, .1) * .2, aa); }
  else if (kind == 2 || kind == 3) { vec2 p = kind == 2 ? q : q.yx; for (int i = -1; i < 2; i++) { float y = p.y - .11 * float(i) + abs(p.x) * .55 - .06; s += cover(max(abs(y) - .013, abs(p.x) - .17), aa) * (.45 + .55 * sq(.5 + .5 * sin(uTime * 2.6 - float(i) * 1.1))); } }
  return vec2(min(s, 1.), smoothstep(0., -.06, e)); }
void main(){
  vec3 v = uFlip ? vec3(uEye.x, -uEye.y, uEye.z) : uEye, n = normalize(vN); if (dot(n, v) < 0.) n = -n; vec2 uv = gl_FragCoord.xy / uSize; vec4 w = rings(); vec3 col = vec3(0.); float alpha = uAlpha;
  vec2 g = floor(vW.xz + .5), q = vW.xz - g; float aa = (abs(dFdx(vW.x)) + abs(dFdy(vW.x)) + abs(dFdx(vW.z)) + abs(dFdy(vW.z))) * .55, nv = max(dot(n, v), 0.);
  if (vM == 0) { // glass: what is behind it shows through, bent, and a column of light can stand inside
    vec4 t = texelFetch(uTrail, ivec2(g) + 2, 0), b = texelFetch(uBeat, ivec2(g) + 2, 0); float x = dot(n, uRight), s = vAo; vec3 tint = mix(uBody[0], uBody[1], smoothstep(.05, .95, s)), hue = b.rgb * b.rgb;
    float ao = mix(.22, 1., smoothstep(-.02, .3, s)) * (1. - .55 * smoothstep(.6, 1., abs(dot(n, vec3(vC.x, 0., vC.y))))); vec3 through = texture(uSoft, uv - vec2(x, n.y) * .03).rgb;
    float since = (1. - b.a) * 3., struck = step(.001, b.a), front = since * 1.5, run = struck * (exp(-sq((s - front) * 4.)) * exp(-since * .7) * 1.4 + smoothstep(front + .12, front - .3, s) * exp(-since * 1.25));
    float deep = sqrt(max(0., 1. - x * x)), core = exp(-x * x * 7.), breath = .75 + .25 * sin(uTime * .8 + vC.z * 40.), ember = (.1 + .9 * smoothstep(.15, 1.05, s)) * breath;
    Lit l = light(vW, n, v, .2, ao, 1., .3); col = through * mix(vec3(1.), tint * 1.3, mix(.95, .7, uNight) * deep) * mix(1., .75, deep * uNight) + tint * (l.dif * mix(.62, .16, uNight) + .035) * ao;
    col += tint * (core * ember * .34 + pow(1. - deep, 3.) * .25 * (.4 + .6 * s)) * mix(.3, 1., uNight) * ao + tint * t.a * core * .16 * uNight; col = mix(col, col * .4, smoothstep(.78, 1., abs(x)) * mix(.75, 1., uNight)); col += (hue * 1.5 + tint * .12) * run * (core * 1.15 + .16 * deep) + uLine * uGlory * core * .4; col = mix(col, col * 1.35 + w.rgb * .1, min(1., w.a));
    float ends = smoothstep(.0, .12, s) * smoothstep(1., .9, s), line = exp(-sq((x + .56) * 13.)) * .85 + exp(-sq((x + .3) * 7.)) * .12 + exp(-sq((x - .74) * 20.)) * .3; col += (uSunC * .55 + uAmb[0] * .5) * line * ends * mix(.5, 1., ao) + (polish(n, v, vec3(.05), .07, 0.) * 1.3 + l.spe * .1) * mix(.4, 1., ao); }
  else if (vM == 1) { // the top of a key: lacquer, deep enough to mirror whoever stands on it
    float ao = open(vW), sh = shadow(vW, n); vec4 t = texelFetch(uTrail, ivec2(g) + 2, 0), b = texelFetch(uBeat, ivec2(g) + 2, 0); vec3 base = uTop * vC, hue = t.rgb * t.rgb, note = b.rgb * b.rgb; float since = (1. - b.a) * 3., hit = b.a > 0. ? exp(-since * 2.2) : 0.;
    vec2 in_ = inlay(q, int(vAo + .5), aa); float soft = exp(-dot(q, q) * 5.); base = mix(base, mix(base, hue, .34) * (.6 + .6 * soft), t.a * .8);
    Lit l = light(vW, n, v, .32, ao, sh, 0.); col = base * l.dif; vec3 r = polish(n, v, vec3(.05), .16, .075) * 2.2; vec4 m = vec4(0.); float hits = 0.;
    for (int i = 0; i < 5; i++) { vec4 c = texture(uMirror, uv + (i == 0 ? vec2(0.) : vec2(float(i % 2 * 2 - 1), float(i / 3 * 2 - 1)) * 1.6) / uSize); if (abs(c.a - 8. - vW.y) < .3) { m.rgb += c.rgb; hits += 1.; } }
    r = mix(r, m.rgb / max(hits, 1.) * .3, hits / 5.); col += r * ao * mix(.55, 1., sh) + l.spe * .1; col += hue * t.a * soft * .1 * uNight + note * hit * (.5 + soft);
    vec3 gold = metal(normalize(n + vec3(q.x, 0., q.y) * .25), v, vec3(1.), .34, ao, sh) + hue * t.a * (.5 + .7 * uNight) + note * hit * 3. + uLine * w.a * .5 * uNight; col = mix(col, gold * mix(vec3(.62, .5, .34), vec3(1.), smoothstep(.25, .7, uNight)), min(1., in_.x * 1.1)); col += w.rgb * .05 + uLine * uGlory * .03; }
  else if (vM == 2) { float sh = shadow(vW, n); Lit l = light(vW, n, v, .3, vAo, sh, 0.); col = uTop * vC * .62 * l.dif + polish(n, v, vec3(.05), .14, .03) * 1.8 * vAo + l.spe * .25; col += w.rgb * .03; }
  else if (vM == 3) { col = metal(n, v, vC * uTint, .2, vAo, shadow(vW, n)); col += vC * uTint * vec3(1., .72, .36) * (uGlow + uGlory * .12) + (w.rgb * .5 + uLine * .1) * min(1., w.a) * uNight; }
  else if (vM == 4) { float sh = shadow(vW, n); Lit l = light(vW, n, v, .7, vAo, mix(.35, 1., sh), .45); vec3 c = uTint * vC; col = c * l.dif * mix(.6, 1., vAo) + c * c * (.12 + uGlow) + mix(c, vec3(1.), .35) * pow(1. - nv, 2.6) * (.16 + .5 * dot(uSunC, vec3(.2)) * (.4 + .6 * sh)) * vAo; }
  else if (vM == 5) { Lit l = light(vW, n, v, .5, vAo, mix(.5, 1., shadow(vW, n)), .5); vec3 c = uTint * vC; col = c * (l.dif + .05) + vec3(1., .5, .35) * c * pow(1. - nv, 3.) * .12 + l.spe * .05; }
  else if (vM == 6) { Lit l = light(vW, n, v, .38, vAo, shadow(vW, n), 0.); col = vec3(.016, .012, .024) * l.dif + polish(n, v, vec3(.05), .3, 0.) * .9 + l.spe * .3; }
  else if (vM == 8) { // enamel with a sign on it
    int k = int(vC.z + .5); vec2 p = vC.xy * 2. - 1.; float e = fwidth(p.x) + fwidth(p.y), d; vec3 base = uSign[max(k, 1) - 1]; e *= .7;
    if (k == 1) d = length(p) - .4; else if (k == 2) { vec2 a = vec2(abs(p.x), p.y + .1); d = max(a.x * .866 + a.y * .5 - .3, -a.y - .3) - .06; } else if (k == 3) d = max(abs(p.x), abs(p.y)) - .35;
    else { vec2 a = vec2(abs(p.x), p.y); float body = a.y > .05 ? length(vec2(a.x, a.y - .1)) - .27 : a.x - .27 - .16 * sq(clamp((.05 - a.y) / .3, 0., 1.)); d = min(max(body, -a.y - .27), length(a - vec2(0., -.36)) - .1); d = min(d, length(a - vec2(0., .41)) - .055); }
    float r = length(p), ic = cover(d, e), ring = cover(abs(r - .8) - .012, e); vec3 m = normalize(n + uRight * p.x * .3 + vec3(0., 1., 0.) * p.y * .2); Lit l = light(vW, m, v, .25, 1., mix(.4, 1., shadow(vW, n)), .3);
    base *= mix(1.15, .6, smoothstep(.1, 1., r)); vec3 gold = metal(m, v, vec3(1.), .3, 1., 1.); col = base * (l.dif * .9 + .16 + uGlow); col = mix(col, gold, ring * .8); col = mix(col, vec3(1., .95, .86) * (l.dif * .5 + .42 + uGlow * 1.2), ic); col += polish(m, v, vec3(.05), .1, .05) * 1.5; }
  else if (vM == 9) { col = uTint * vC * (uGlow) * mix(.55, 1.25, nv * nv); }
  else if (vM == 10) { // the stream
    vec2 p = vW.xz; float a = noise(p * vec2(3., 5.) + vec2(uTime * .5, uTime * .12)), b = noise(p * vec2(7., 4.) - vec2(uTime * .4, -uTime * .3)); vec3 m = normalize(vec3((a - .5) * .34 + (b - .5) * .2, 1., (b - .5) * .4)); float sh = shadow(vW, n); Lit l = light(vW, m, v, .12, open(vW), sh, 0.);
    vec3 deep = mix(uBody[1], uBody[0], .4) * .1; col = deep * (l.dif * 1.4 + .25) + polish(m, v, vec3(.09), .06, .1) * 2.2 + l.spe * .6; float th = abs(fract((vW.z + .5) * 5. + (a - .5) * .7) - .5) * 2.; col += uBody[1] * smoothstep(.24, .0, th) * (.12 + .5 * sq(noise(vec2(p.x * 2.4 - uTime * .9, floor((vW.z + .5) * 5.) * 7.)))) * mix(.5, 1., uNight) + w.rgb * .2; }
  else if (vM == 12) { // and where it falls, five strings of light
    float x = vC.x * 5., th = abs(fract(x + .07 * sin(vAo * 14. - uTime * 3.)) - .5) * 2., id = floor(x), fl = noise(vec2(id * 9.1, vAo * 5. - uTime * 1.7)), k = smoothstep(.34, .0, th) * (.25 + 1.1 * fl) + .1 * noise(vec2(vC.x * 24., vAo * 3. - uTime * 1.3)); k *= sq(1. - vAo) * smoothstep(0., .03, vAo); o = vec4(mix(uBody[1], vec3(1.), .25) * k * mix(.8, 1.1, uNight) * smoothstep(0., 1., vIn) * (1. - uGone), k * .5); return; }
  else if (vM == 11) { // the rose: gold tracery before the light of home
    vec2 p = vC.xy * 2. - 1.; float r = length(p), e = (fwidth(p.x) + fwidth(p.y)) * .7, d = 9., d2 = 9.; for (int i = 0; i < 12; i++) { float a = float(i) * .5235988; vec2 c = vec2(cos(a), sin(a)); d = min(d, abs(length(p - c * .43) - .43)); if (i % 2 == 0) d2 = min(d2, abs(length(p - c * .23) - .23)); }
    float k = cover(d - .013, e) + cover(d2 - .009, e) + cover(abs(r - .43) - .012, e) + cover(abs(r - .9) - .016, e) + cover(r - .075, e); k = min(k, 1.); float pulse = 1. + .05 * sin(uTime * 1.3) + .16 * uHome;
    vec3 in_ = mix(vec3(1., .82, .5), vec3(1., .47, .13), smoothstep(0., 1., r)) * mix(2.6, .75, smoothstep(0., .95, r)) * pulse * mix(.72, 1., uNight); in_ *= .9 + .1 * noise(vec2(atan(p.y, p.x) * 7., r * 3. - uTime * .3)); vec3 rim = vec3(.34, .13, .03) * (1.1 - r * .5) + vec3(1., .6, .25) * .16; col = mix(in_, rim, k); }
  else { float sh = shadow(vW, n); Lit l = light(vW, n, v, .6, 1., sh, .5); col = uTint * (l.dif + .25) + uTint * uGlow; alpha *= .85; }
  // it all comes out of the mist, and goes back into it
  vec3 back = texture(uBack, uv).rgb; float k = smoothstep(0., 1., vIn) * smoothstep(1., .35, uGone + noise(vW.xy * 1.3 + vW.z) * uGone * .5), low = uFlip ? 1. : smoothstep(uFade.x, uFade.y, gl_FragCoord.y); 
  if (uFlip) { o = vec4(col * k * exp(-(vW.y - vFloor) * .7), vFloor + 8.); return; }
  col = mix(back, min(col, vec3(3.2)), k * low); o = vec4(col * alpha, alpha); }`;
const DARK = HEAD + `void main(){}`;

/* ---------- the air behind ---------- */
const BVS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.,-1.), vec2(3.,-1.), vec2(-1.,3.)); out vec2 u; void main(){ u = P[gl_VertexID] * .5 + .5; gl_Position = vec4(P[gl_VertexID], 0., 1.); }`;
// Soft things first, at half size: the colour of the hour, mist, and curtains of light that hang in it like the pipes of a far-off organ
const AIR = HEAD + `
in vec2 u; out vec4 o; uniform vec3 uPaper[3], uHill[2], uOrbC, uOrb, uLine; uniform vec2 uSize; uniform float uTime, uNight, uGlory; uniform vec3 uPluck[5]; ${NOISE}
void main(){ float m = min(uSize.x, uSize.y), tall = uSize.y / m; vec2 p = u * uSize / m; float day = 1. - smoothstep(.3, .7, uNight);
  vec3 c = u.y < .46 ? mix(uPaper[2], uPaper[1], smoothstep(-.1, .46, u.y)) : mix(uPaper[1], uPaper[0], smoothstep(.46, 1.05, u.y));
  vec2 d = p - uOrb.xy * uSize / m; float r = length(d), R = uOrb.z;
  float f = mist(p * 1.35 + vec2(uTime * .011, 0.) + .9 * mist(p * 2.1 - uTime * .008)), g = mist(p * vec2(.9, 2.6) + vec2(-uTime * .017, 4.));
  c *= .72 + .56 * f; c = mix(c, uPaper[2] * 1.25 + uHill[1] * .04, smoothstep(.42, .78, g) * .34 * smoothstep(1.05, .2, u.y));
  for (int k = 0; k < 3; k++) { float i = float(k), y0 = (.34 + .13 * i) * tall + .1 * sin(p.x * (1.5 + i * .5) + i * 2.3 + uTime * (.05 + .013 * i)) + .05 * sin(p.x * 3.7 - i * 1.7 - uTime * .07), q = p.y - y0, x = p.x + .12 * noise(vec2(p.x * 3., uTime * .06 + i * 9.)) + q * .16 * (i - 1.); vec3 pl = uPluck[k * 2], pm = uPluck[min(4, k * 2 + 1)];
    float rays = .35 + .65 * noise(vec2(x * 21. + i * 11., uTime * .16)) * noise(vec2(x * 8. - i * 5., uTime * .1 + 3.)) * 2.2, near = exp(-sq_(p.x - pl.x)) * pl.z * exp(-pl.y * 1.1) + exp(-sq_(p.x - pm.x)) * pm.z * exp(-pm.y * 1.1);
    float veil = smoothstep(-.035, .05, q) * exp(-max(q, 0.) * (4.4 - i * .7)) * rays * (.5 + .5 * noise(vec2(p.x * 1.6 + i * 4., uTime * .05))) * (.5 + near * 1.6 + uGlory * .7); vec3 h = mix(uHill[0], uHill[1], clamp(q * 2.4 + i * .25, 0., 1.)); c = mix(c, h * mix(.62, 1.05, day), min(.8, veil * mix(.62, .7, day))); }
  c += uOrbC * vec3(1., .86, .8) * (.2 * exp(-max(r - R, 0.) * 7.) + .05 * exp(-r * 2.2)) * mix(.6, .7, uNight) * (.75 + .5 * f) * (1. + uGlory * .5); o = vec4(c, 1.); }`.replace(/sq_\(([^()]+)\)/g, 'pow(($1) * 2.6, 2.)');
// Then everything with a fine edge: the cymbal, gold dust, and five strings that run through the whole picture like a stave
const STAVE = `
uniform vec4 uStave; uniform float uTall;
float sway(float x, float t){ return uStave.x * uTall + uStave.y * (.075 * sin(x * 1.35 + uStave.z + t * .06) + .04 * sin(x * 2.9 + uStave.w - t * .083)) + (x - .8) * uStave.y * .06; }
float gap(float x, float t){ float k = .5 + .5 * sin(x * 1.15 + uStave.z * 1.7 - t * .05); return .007 + .034 * k * k; }`;
const BACK = HEAD + `
in vec2 u; out vec4 o; uniform sampler2D uSoft; uniform vec3 uLine, uOrbC, uOrb; uniform vec2 uSize; uniform vec4 uQuiet; uniform float uTime, uNight, uGlory; uniform vec3 uPluck[5]; ${NOISE} ${RINGS} ${STAVE}
void main(){ float m = min(uSize.x, uSize.y), px = 1. / m, day = 1. - smoothstep(.3, .7, uNight); vec2 p = u * uSize / m; vec4 w = rings(); vec3 c = texture(uSoft, u).rgb; vec2 qt = max(uQuiet.xy - u, u - uQuiet.zw); float loud = mix(.16, 1., smoothstep(-.02, .07, max(qt.x, qt.y)));
  // the cymbal: hammered gold, turned in fine grooves, with the light standing on it in two fans
  vec2 d = p - uOrb.xy * uSize / m; float r = length(d), R = uOrb.z, a = atan(d.y, d.x);
  if (r < R * 1.02) { float t = r / R, bow = t < .27 ? .62 + .38 * (1. - t / .27) : 1.; float turn = a + .05 * sin(uTime * .5), f1 = pow(abs(cos(turn - .75)), 9.), f2 = pow(abs(cos(turn + .62)), 26.), gr = .5 + .5 * sin(t * R / px * .55), lathe = noise(vec2(t * 90., 1.)) * .6 + noise(vec2(t * 34., 7.)) * .4;
    float hammer = noise(d / R * 7.) * .5 + noise(d / R * 15.) * .3, lit = .42 + .16 * (d.y / R) + (f1 * .85 + f2 * .55) * (.25 + .75 * smoothstep(.27, .34, t)) * (.7 + .5 * lathe) + (lathe - .5) * .22 + (hammer - .4) * .2; if (t < .27) { vec2 b = d / (R * .27); lit = .5 + .6 * clamp(dot(vec3(b, sqrt(max(0., 1. - dot(b, b)))), normalize(vec3(-.4, .75, .5))), 0., 1.) - .25 * smoothstep(.8, 1., length(b)); }
    lit *= 1. - .35 * smoothstep(.02, .0, abs(t - .275)); lit += .5 * smoothstep(.02, .0, abs(t - .985)); vec3 gold = mix(uOrbC * vec3(1., .74, .42), uOrbC, clamp(lit, 0., 1.)) * lit * mix(1.25, 1.35, uNight) * (1. + uGlory * .4); gold = mix(gold, uOrbC * .03, smoothstep(.045 + px / R, .045 - px / R, t)); c = mix(c, gold, smoothstep(R + px, R - px, r)); }
  for (int i = 1; i < 5; i++) { float f = float(i), q = R * (1.14 + .2 * f + .06 * f * f) + .0018 * sin(uTime * 1.1 - f * .9); c += uOrbC * smoothstep(px * 1.4, 0., abs(r - q)) * (.2 - .04 * f) * mix(.7, 1., uNight) * loud * (.55 + .45 * sin(a * 2. + f + uTime * .1)); }
  // dust, some of it far away and out of focus
  for (int k = 0; k < 3; k++) { float s = k == 0 ? 7. : k == 1 ? 19. : 41.; vec2 g = p * s + vec2(uTime * .012 * float(k + 1), -uTime * .02) + float(k) * 7.3, i = floor(g); float h = hash(i + float(k) * 5.); if (h < .72) continue; vec2 q = fract(g) - .5 - (vec2(hash(i + 3.1), hash(i + 7.7)) - .5) * .7; float z = k == 0 ? .035 + .05 * hash(i + 9.) : (.8 + 1.1 * hash(i + 9.)) * px * s, e = length(q), tw = .5 + .5 * sin(uTime * (.3 + h) + h * 70.), b = k == 0 ? .022 * smoothstep(z, 0., e) : smoothstep(z, 0., e) * (.25 + .9 * tw * tw); c += uLine * b * loud * (1. + w.a * 6. + uGlory * 2.) * mix(.22, 1., uNight); }
  // the stave
  float t = uTime, x = p.x, h = .004, y = sway(x, t), gp = gap(x, t), sl = (sway(x + h, t) - y) / h, dg = (gap(x + h, t) - gp) / h, v = (p.y - y) / gp, ends = smoothstep(-.02, .5, x) * smoothstep(-.02, .5, uSize.x / m - x) * .6 + .4; float sheen = smoothstep(2.3, 0., abs(v)) * (.35 + .65 * noise(vec2(x * 2.2 - t * .12, 2.)));
  if (day > .5) c = mix(c, uLine, sheen * .1 * loud * ends); else c += uLine * sheen * .028 * loud * ends;
  for (int i = 0; i < 5; i++) { float f = float(i) - 2.; vec3 pl = uPluck[i]; float hum = pl.z * exp(-pl.y * 1.5), env = exp(-pow((x - pl.x) * 1.7, 2.)), yy = y + f * gp + hum * env * sin(pl.y * 34.) * cos((x - pl.x) * 21.) * .013; float q = abs(p.y - yy) / sqrt(1. + (sl + f * dg) * (sl + f * dg)), run = pow(.5 + .5 * sin(x * 2.6 - t * .55 + f * .5), 4.), b = (.22 + .6 * run + hum * env * 5. + w.a * 2.2 + uGlory * 1.2) * loud * ends;
    float line = smoothstep(px * 1.5, px * .25, q), glow = exp(-q * 95.) * .16; if (day > .5) { c = mix(c, uLine * .9, min(1., line * (.35 + b * .5))); c += uLine * glow * b * .5; } else c += uLine * (line * (.3 + b) + glow * b); }
  o = vec4(c + w.rgb * .035 * mix(.3, 1., uNight), 1.); }`;

/* ---------- small lights, silk, and the last steps ---------- */
// every small light is a square facing you: 0 a glow, 1 a floating light, 2 a spark, 3 light that falls out of a pipe, 4 a note on the stave
const GVS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in float k; uniform mat4 uView; uniform vec2 uPt; out vec2 u; out vec4 c; flat out int kind;
void main(){ u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; c = b; kind = int(k + .5); gl_Position = uView * vec4(a.xyz, 1.) + vec4(u * a.w * uPt, kind == 0 ? -.01 : -.004, 0.); }`;
const GFS = HEAD + `
in vec2 u; in vec4 c; flat in int kind; uniform float uNight; out vec4 o; void main(){ float r = length(u), a, f = max(0., 1. - r), solid = 0.;
  if (kind == 0) a = f * f * f;
  else if (kind == 1) a = smoothstep(.34, .24, r) * (.55 + .6 * smoothstep(.3, 0., length(u - vec2(-.06, .08)))) + smoothstep(.035, 0., abs(r - .36)) * .35 + f * f * f * .4;
  else if (kind == 2) a = smoothstep(.34, 0., r) * 2. + f * f * f * .35;
  else if (kind == 3) a = exp(-u.x * u.x * 24. / (1. + (1. - u.y) * 1.4)) * smoothstep(-1., .8, u.y) * smoothstep(1., .8, u.y);
  else { float e = length(mat2(.92, -.39, .39, .92) * u * vec2(1., 1.5)); a = smoothstep(.3, .22, e) * 1.6 + f * f * f * .7 * smoothstep(.2, .7, uNight); solid = (1. - smoothstep(.3, .7, uNight)) * a / 1.6; }
  o = vec4(c.rgb * a * c.a, min(1., solid * c.a)); }`;
const RVS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 q; uniform mat4 uView; out vec3 vN; out vec4 c; void main(){ c = q; vN = n; gl_Position = uView * vec4(p, 1.); }`;
const RFS = HEAD + `
in vec3 vN; in vec4 c; uniform vec3 uC[5], uEye, uSun, uSunC, uAmb[2]; uniform float uNight; out vec4 o; void main(){ vec3 n = normalize(vN); float side = dot(n, uEye); if (side < 0.) n = -n; vec3 t = uC[int(c.z + .5)]; float e = abs(c.x), hem = smoothstep(.13, .05, abs(e - .82));
  vec3 col = t * (uAmb[0] * .8 + uSunC * abs(dot(n, uSun)) * .5 + .16) * (side < 0. ? .55 : 1.) + t * pow(1. - abs(side), 2.) * .5; col = mix(col, vec3(1., .74, .4) * (.5 + .9 * abs(dot(n, normalize(vec3(-.3, .8, .5))))), hem * .75); float a = c.y * mix(.72, .95, hem) * smoothstep(1., .93, e); o = vec4(col * a, a); }`;
const DOWN = HEAD + `
in vec2 u; out vec4 o; uniform sampler2D uT; uniform vec2 uStep; uniform int uFirst;
vec4 s(vec2 d){ vec3 c = texture(uT, u + d * uStep).rgb; if (uFirst == 1) { c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 2.1, l) / (1. + l * .16); } return vec4(c, 1.); }
void main(){ o = s(vec2(0.)) * .2 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .075; }`;
const UP = HEAD + `
in vec2 u; out vec4 o; uniform sampler2D uT; uniform vec2 uStep; uniform float uK; vec4 s(float x, float y){ return texture(uT, u + vec2(x, y) * uStep); }
void main(){ o = (s(0., 0.) * 4. + (s(1., 0.) + s(-1., 0.) + s(0., 1.) + s(0., -1.)) * 2. + s(1., 1.) + s(-1., 1.) + s(1., -1.) + s(-1., -1.)) / 16. * uK; }`;
// Bring the light into the range of a screen: colours stay as they are, only the brightest ones bend toward white
const LAST = HEAD + `
in vec2 u; out vec4 o; uniform sampler2D uT, uB; uniform float uBloom, uEdge; ${NOISE}
void main(){ vec3 c = texture(uT, u).rgb + texture(uB, u).rgb * uBloom; vec2 d = (u - .5) * vec2(1., .9); c *= 1. - uEdge * smoothstep(.25, .85, length(d));
  float x = min(c.r, min(c.g, c.b)), off = x < .08 ? x - 6.25 * x * x : .04; c -= off * .6; float p = max(c.r, max(c.g, c.b)); if (p > .7) { float q = 1. - .09 / (p + .3 - .7); c *= q / p; float g = 1. - 1. / (.17 * (p - q) + 1.); c = mix(c, vec3(q), g); }
  c = pow(max(c, 0.), vec3(1. / 2.2)); c += (hash(gl_FragCoord.xy) + hash(gl_FragCoord.yx + 7.) - 1.) / 255.; o = vec4(c, 1.); }`;
G.LIGHT = { VS, FS, DARK, BVS, AIR, BACK, GVS, GFS, RVS, RFS, DOWN, UP, LAST };
})(window);
