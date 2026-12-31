// The game itself: walking, resting, time, the controls and the words.
(function (G) {
const { LEVELS, STAGE, ROMAN, PARTS, TURNED, MUSIC, SCENE, SAY } = G, R = G.RULES, { same, at, tile } = R, { t: T_ } = SAY, $ = i => document.getElementById(i), page = document.body;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, KEY = 'everyone-i-was', LAST = STAGE - 1, FONT = "Newsreader,'Songti SC',Georgia,serif";

/* ---------- state ---------- */
// E: every self, in the order they were born. cur is the one walking, and also sits in E[ci].
// mode: title, play, rew (time runs back), perf (a passage is played), win, full (the whole piece)
let lv = 0, E = [], ci = 0, cur = null, old = null, vt = 0, mode = 'title', msg = '', shake = 0, best = {}, seen = 0, ins = {}, snd = true;
let song = null, perf = null, plan = [], stepAt = 0, scrub = null, idleAt = 0, hintAt = {}, guide = -1, usedKeys = 0, dl = null, road = null, tongue = '', introAt = 0, day = false;
const L = () => LEVELS[lv], W = (i = lv) => SAY.level(LEVELS[i], i), who = (i, l = lv) => { const k = ins[l] && ins[l][i]; return MUSIC.PLAY.includes(k) ? k : PARTS[l][i] || 'harp' };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, best, lv, seen, ins, lang: tongue })) } catch (e) {} };
const full = p => Array.from({ length: L().T + 1 }, (_, t) => at(p, t));
function restore() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}'); lv = Math.min(Math.max(0, o.lv | 0), STAGE); seen = o.seen | 0; ins = o.v === 2 && o.ins || {}; tongue = o.lang || '';
    for (const [k, e] of Object.entries(o.best || {})) { const l = LEVELS[k]; if (!l || !Array.isArray(e)) continue;
      // before version 2, some levels were stored the other way up
      const E2 = !o.v && TURNED.includes(+k) ? e.map(p => p.map(([x, y]) => [x, l.m.length - 1 - y])) : e;
      if (E2.every(p => p.length === l.T + 1 && p.every(q => tile(l, ...q) !== null)) && (l.free || R.won(l, E2))) best[k] = E2 }
  } catch (e) {}
  SAY.set(tongue || SAY.guess());
}

/* ---------- sound ---------- */
let ac = null, live = null, group = null, bus = null, tuning = false, under = null, bedKey = '', later = [];
function audio() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); live = MUSIC.rig(ac); live.out.gain.value = snd ? 1 : 0; group = live.group(); MUSIC.load() } catch (e) { ac = null }
}
const soon = () => ac.currentTime + .005;
const pluck = (k, n, g, d = 0) => { if (ac) live.note(group, { k, n, g }, soon() + d) };
// Every step turns the crank by one beat: your own note, those of everyone who walks with you, and the harp and basses that belong under them.
function hear(n, only) {
  if (!ac) return; later = []; const now = soon();
  MUSIC.stepNotes(lv, E, i => who(i), n).forEach(e => { const band = e.i === undefined, mine = !band && E[e.i] === cur; if (only && band) return; const q = { ...e, g: e.g * (only ? .6 : band ? .9 : mine ? 1 : .55) }, t = now + e.d + (mine || band ? 0 : .012); if (e.d < .05) live.note(group, q, t); else later.push({ q, t }); SCENE.strike(e.n, e.g, e.d) });
}
function flush() { if (ac && later.length) { const now = ac.currentTime; later = later.filter(({ q, t }) => { if (t > now + .05) return true; live.note(group, q, Math.max(t, now)); return false }) } }
// The chord under the step you are on is held for as long as you think.
function bed(t) {
  if (!ac || ac.state !== 'running' || !MUSIC.loaded()) return; const on = (playing() || mode === 'win') && !perf || mode === 'title', n = mode === 'title' ? Math.floor(t / 5) % 16 : scrub !== null ? Math.round(scrub) : cur ? cur.length - 1 : 0, l = mode === 'title' ? STAGE : lv, key = on ? l + ':' + Math.floor(Math.max(0, n - 1) / MUSIC.barOf(l)) : '';
  if (key === bedKey) return; bedKey = key; under = under || live.under(); if (on) under.set(MUSIC.bed(l, n), .17); else under.stop();
}
const chime = () => { const c = MUSIC.chordsOf(lv)[0]; c.tri.concat(c.tri).forEach((pc, j) => pluck('harp', MUSIC.near(pc, 60) + (j > 2 ? 12 : 0), .3, .06 + j * .075)); [0, 1, 2].forEach(j => pluck('chime', MUSIC.near(c.tri[j], 76 + j * 4), .26, .5 + j * .13)) };
const thud = () => { pluck('cello', 38, .2); pluck('marimba', 45, .12) };
function hush() { if (bus) bus.stop(); bus = null }
// While you think, the box lets go of a single quiet note now and then.
function idle() {
  if (!ac || ac.state !== 'running' || !(mode === 'play' || mode === 'title') || scrub !== null || document.hidden || ac.currentTime < idleAt) return;
  const l = mode === 'title' ? STAGE : lv, c = MUSIC.chordsOf(l)[Math.floor(Math.max(0, (cur && mode === 'play' ? cur.length - 1 : 0) - 1) / MUSIC.barOf(l))], k = Math.random() < .55 ? 'harp' : 'chime', n = Math.random() < .35 ? 2 : 1; for (let j = 0; j < n; j++) pluck(k, MUSIC.near(c.pad[Math.random() * 3 | 0], (k === 'harp' ? 66 : 78) + Math.random() * 9), k === 'harp' ? .13 : .09, j * .42); idleAt = ac.currentTime + 2.8 + Math.random() * 3.6;
}
const busy = (s = 5) => { if (ac) idleAt = ac.currentTime + s };

/* ---------- walking ---------- */
function load(n, keep) {
  lv = n; E = [[R.start(L())]]; ci = 0; cur = E[0]; old = null; vt = 0; mode = 'play'; perf = null; msg = ''; plan = []; scrub = null; guide = -1; later = []; road = null; hush(); pop(); page.classList.remove('title'); if (!keep) save();
  dress(); if (!calm) { page.classList.add('intro'); introAt = performance.now() + 1700 } cards(); ui(); busy(3);
}
const settle = () => { if (introAt) { introAt = 0; page.classList.remove('intro') } };
async function onward(n) { $('card').style.display = 'none'; await SCENE.leave(); load(n) }
function dress(quick, place = L()) { G.first = mode === 'title'; const look = SCENE.level(place, quick); paint(look); document.querySelector('meta[name=theme-color]').content = look.paper[0]; size = ''; layout() }
function paint(k) { const r = document.documentElement.style; for (const [n, v] of [['--ink', k.ink || '#fff'], ['--gold', k.ink || '#fbe3b4'], ['--pane', k.day ? '#fffaf0' : mixHex(k.paper[0], '#05061a', .45)], ['--on', k.ink || '#fff'], ['--hair', k.day ? 'rgba(122,74,28,.24)' : 'rgba(251,222,170,.26)'], ['--warm', k.day ? '#dd9d45' : '#f8d08a'], ['--night', k.paper[0]]]) r.setProperty(n, v); day = !!k.day }
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const nudge = m => { shake = 1; plan = []; thud(); if (m) msg = m; ui() };
const playing = () => mode === 'play' || mode === 'rew';
function act(d) {
  if (open() || !playing() || !cur) return; audio(); busy(); settle(); if (mode === 'rew') { vt = 0; mode = 'play' } scrub = null; pop();
  const l = L(), n = cur.length - 1, p = cur[n]; if (n >= l.T) return; let q = p; msg = '';
  if (d) {
    q = [p[0] + d[0], p[1] + d[1]]; const c = tile(l, ...q), why = R.ground(l, p, q);
    if (why) return nudge(why === 'climb' ? T_('climb') : why === 'ledge' ? T_('ledge') : '');
    if (!R.afloat(l, E, ci, n)) return nudge(T_('stuck'));
    if (R.isGate(c) && !l.all) { cur.push(p); const ok = R.opened(l, E, c, n + 1, { cur, lim: ci }), later = R.opened(l, E, c, n + 1, { cur }); cur.pop(); if (!ok) return nudge(T_(later ? 'after' : 'shut')) }
  }
  cur.push(q); stepAt = performance.now(); const c = tile(l, ...q), t = n + 1; hear(t);
  if (c === 'n' && !same(p, q) && !E.some(e => e !== cur && R.golden(l, [e], t))) chime();
  if (R.struck(l, E, t)) msg = T_('bells');
  else if (d && R.isGate(c) && !R.opened(l, E, c, t, { cur })) msg = T_(c === 'E' ? 'oweBell' : 'owe', t);
  if (!lv && E.length === 1 && c === 'a') msg = T_('first');
  if (R.won(l, E, cur)) return win();
  if (l.all && c === 'G') msg = T_(R.passes(l, E, cur).some(o => !o.ok) ? 'homeOwe' : 'homeNow');
  if (t >= l.T) { const w = cur; setTimeout(() => { if (cur === w && cur.length > l.T) rest() }, calm ? 0 : 420) } ui();
}
// Someone new, or nobody if everyone has already walked
function next() {
  old = null; if (E.length < L().K) { ci = E.length; cur = [R.start(L())]; E.push(cur) } else { ci = -1; cur = null }
}
function rest() {
  if (!playing() || !cur || cur.length < 2) return; plan = []; audio(); busy(); vt = Math.max(vt, cur.length - 1); cur = null; ci = -1;
  if (R.won(L(), E)) return win();
  msg = ''; mode = 'rew'; next(); if (!lv && ci === 1 && R.opened(L(), E, 'A', L().T, {})) msg = T_('second');
  if (!cur) { const o = R.passes(L(), E).find(o => !o.ok), s = R.sunk(L(), E)[0]; msg = L().free ? T_('full') : (o ? T_('nobody', o.t) : s ? T_('drowned', s.t) : T_(L().all ? 'notAll' : 'last')) + T_('more') }
  ui();
}
function undo() { if (!playing() || !cur) return; plan = []; later = []; mode = 'play'; msg = ''; if (cur.length > 1) { cur.pop(); vt = Math.min(vt, cur.length - 1); ui() } else back() }
function back() {
  if (!playing()) return; plan = []; later = [];
  if (old) { E[ci] = old; next(); msg = '' }                              // changed your mind: they walk as they did before
  else { if (cur) { if (E.length < 2) return; E.pop() } E.pop(); next(); msg = '' }
  mode = 'rew'; ui();
}
// Walk one of the old selves again, while everyone else repeats what they did.
function again(i) {
  if (!E[i] || E[i] === cur || mode === 'full') return; hush(); perf = null; pop(); audio(); E = E.slice();      // the finished version stays as it is
  if (old) E[ci] = old; else if (cur && cur.length < 2) E.pop();
  vt = Math.min(vt, L().T); old = E[i]; ci = i; cur = E[i] = [R.start(L())]; plan = []; mode = 'rew'; msg = T_('redo', i + 1); cards(); ui();
}
function win() { E = E.map(full); cur = null; ci = -1; old = null; plan = []; best[lv] = E; seen = Math.max(seen, lv + 1); save(); mode = 'win'; msg = ''; pop(); chime(); SCENE.release(E.flatMap((_, i) => [i, i, i])); setTimeout(() => { if (mode === 'win' && !perf && best[lv] === E) play() }, calm ? 300 : 1500); ui() }

// Tap a tile and walk there, one step at a time, if there is a way at this very moment.
function route(goal) {
  const l = L(), from = cur[cur.length - 1], t0 = cur.length - 1, seenAt = { [from]: null }; let layer = [from];
  for (let t = t0 + 1; t <= l.T && layer.length; t++) { const nextLayer = [];
    for (const p of layer) for (const d of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const q = [p[0] + d[0], p[1] + d[1]], c = tile(l, ...q), end = same(q, goal); if (q in seenAt || R.ground(l, p, q)) continue;
      if (R.isGate(c) && !(end && l.all) && !R.opened(l, E, c, t, { cur, lim: l.all ? 99 : ci })) continue;
      if (c === '~' && !end && !E.some((e, j) => j < ci && (same(at(e, t), q) || same(at(e, t - 1), q)))) continue;
      seenAt[q] = [p, d]; if (end) { const way = []; let k = q; while (seenAt[k]) { way.unshift(seenAt[k][1]); k = seenAt[k][0] } return way } nextLayer.push(q) } layer = nextLayer }
  return null;
}
function go(goal) {
  if (!playing() || !cur || !goal) return; const p = cur[cur.length - 1]; if (same(p, goal)) return act(null);
  const d = [goal[0] - p[0], goal[1] - p[1]]; if (Math.abs(d[0]) + Math.abs(d[1]) === 1) { plan = []; return act(d) }
  const way = route(goal); if (!way) { audio(); return nudge(T_('noway')) } plan = way.slice(1); act(way[0]);
}

/* ---------- performance ---------- */
const solved = () => LEVELS.map((_, l) => l).filter(l => best[l]).map(l => ({ l, E: best[l] })).sort((a, b) => MUSIC.order(a.l) - MUSIC.order(b.l));
async function begin(make, m, then) {
  hush(); audio(); settle(); later = []; mode = m; msg = ''; const token = perf = { then, i: 0, t0: Infinity }; cards(); ui();
  if (!MUSIC.loaded()) { tuning = true; ui(); await MUSIC.load(); tuning = false; ui() } if (perf !== token) return;
  song = make(); bus = ac ? live.group() : null; const real = ac && ac.state === 'running'; token.wall = !real; token.t0 = (real ? ac.currentTime : performance.now() / 1000) + .55;
}
function run() {
  if (perf.t0 === Infinity) return; const on = ac && ac.state === 'running'; if (perf.wall && on) { perf.t0 += ac.currentTime - performance.now() / 1000; perf.wall = false }
  const n = (perf.wall ? performance.now() / 1000 : ac.currentTime) - perf.t0, S = song;
  if (!perf.wall) while (perf.i < S.ev.length && S.ev[perf.i].t < n + .3) { const e = S.ev[perf.i++], t = perf.t0 + e.t; if (t > ac.currentTime - .06) { live.note(bus, e, Math.max(t, ac.currentTime)); if (e.g > .1) SCENE.strike(e.n, e.g, Math.max(0, t - ac.currentTime)) } }
  const b = S.beat(n), g = [...S.segs].reverse().find(z => z.b <= b + .5) || S.segs[0], in_ = b - g.b;
  if (mode === 'full' && g.end) { // the last tune: everyone walks home on one road
    if (!road) { road = { list: solved().flatMap(s => s.E.map((_, i) => i)).slice(0, 40), once: true }; dress(false, SCENE.ROAD); SCENE.release(road.list.concat(road.list), .5); ui() } vt = Math.max(0, in_ * 1.05); const m = Math.max(0, Math.min(1, (n - S.tm(g.b)) / (S.dur - S.tm(g.b)) * 1.7 - .3));      // and on the way the night paper turns to gold
      road.gild = m * m * (3 - 2 * m); if (m > .62 && !road.day) { road.day = true; paint(G.WORLD.LOOK[LAST]) } }
  else { if (mode === 'full' && g.l !== lv) { lv = g.l; E = best[lv]; dress(true); ui() }
    // the first note belongs to the first step, so the picture runs one step ahead of the beat
    vt = g.T ? Math.max(0, 1 + (in_ < g.T ? in_ : in_ - g.T)) : g.end ? L().T + Math.min(1.9, 1 + Math.max(0, in_)) : 0; perf.loop = g.T && in_ < g.T; perf.lap = g.T && in_ >= g.T ? 1 : 0 }
  if (n > S.dur) { const f = perf.then; perf = null; bus = null; if (!road) vt = L().T + 2; f() }
}
const play = () => begin(() => MUSIC.compose([{ l: lv, E }], false, who), 'perf', () => { mode = 'win'; ui(); cards() });
function perform() { const mine = E.filter(p => p !== cur || p.length > 1).map(full); if (!mine.length) return; best[STAGE] = mine; save(); const keep = { E, ci, cur, old }; E = mine; cur = null; ci = -1; begin(() => MUSIC.compose([{ l: STAGE, E: mine }], false, who), 'perf', () => { ({ E, ci, cur, old } = keep); mode = 'play'; vt = 0; ui(); cards() }); perf.undo = keep }
function symphony() { const s = solved(); if (!s.length) return; menu(false); audio(); road = null; lv = s[0].l; E = s[0].E; cur = null; ci = -1; old = null; plan = []; vt = 0; pop(); page.classList.remove('title'); dress(); begin(() => MUSIC.compose(s, true, who), 'full', () => { if (road) road.once = false; ui(); cards() }) }
function goHome() { perf = null; hush(); load(Math.min(seen, LAST)) }
function halt() { const k = perf && perf.undo; perf = null; hush(); if (mode === 'full') return goHome(); if (k) ({ E, ci, cur, old } = k); mode = 'play'; vt = 0; ui(); cards() }
// Outside claude.ai there is no download service, so the browser saves the file itself.
if (!window.claude) dl = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) } };
window.claude?.use?.('downloads').then(d => { dl = d; cards(); if (open()) menu(true) }).catch(() => {});
async function keep(b) { const t = b.textContent; b.disabled = true; b.textContent = T_('recording'); try { const data = await MUSIC.wav(MUSIC.compose(solved(), true, who)); await dl.save({ filename: 'Everyone I was.wav', data }); b.textContent = t } catch (e) { b.textContent = T_('failed') } b.disabled = false }

/* ---------- the first picture ---------- */
function title() { mode = 'title'; road = { list: [0, 1, 2, 3, 4], once: false }; vt = 9; page.classList.add('title'); dress(false, SCENE.ROAD); words() }
function start() { audio(); pop(); onward(lv); [0, 1, 2, 3, 4].forEach((_, j) => { const n = [89, 88, 86, 81, 82][j]; pluck('chime', n, .3, .1 + [0, .28, .56, 1.12, 2.2][j]); pluck('harp', n - 12, .2, .1 + [0, .28, .56, 1.12, 2.2][j]) }) }

/* ---------- controls ---------- */
function btn(box, t, f, cls) { const e = document.createElement('button'); e.textContent = t; if (cls) e.className = cls; e.onclick = () => { audio(); f(e) }; box.append(e); return e }
function cards() {
  const c = $('card'), n = solved().length; c.style.display = 'none'; c.innerHTML = '';
  if (perf && (mode === 'full' || L().free)) { c.style.display = 'flex'; btn(c, T_('stop'), halt); return }
  if (mode === 'full') { btn(c, T_('again'), symphony, 'go'); if (dl) btn(c, T_('save'), keep); btn(c, T_('home'), goHome); c.style.display = 'flex'; return }
  if (mode !== 'win' && mode !== 'perf') return;
  btn(c, T_(lv < LAST ? 'next' : 'stage'), () => onward(lv < LAST ? lv + 1 : STAGE), 'go'); if (n > 1 && (n > LAST || mode === 'win')) btn(c, T_(n > LAST ? 'all' : 'some'), symphony); if (mode === 'win') { btn(c, T_('hear'), play); btn(c, T_('other'), () => load(lv)) }
  c.style.display = 'flex'; if (mode === 'win' && !calm) c.querySelector('button').focus({ preventScroll: true });
}
// A level in small: five strings, and on them the tune it will play
function strings(l, k, done) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), put = (n, o) => { const e = document.createElementNS(NS, n); for (const a in o) e.setAttribute(a, o[a]); s.append(e) }; s.setAttribute('viewBox', '0 0 200 132'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
  const t = MUSIC.tune(l.tune), v = t.notes.map(n => n.n), lo = Math.min(...v), hi = Math.max(...v, lo + 1), w = lo % 7, mid = x => 62 + 7 * Math.sin(x / 200 * 4.4 + w), gap = x => 4.6 + 1.8 * Math.sin(x / 200 * 3 + w * 2);
  for (let j = -2; j < 3; j++) { let d = ''; for (let x = 0; x <= 200; x += 10) d += (x ? 'L' : 'M') + x + ' ' + (mid(x) + j * gap(x)).toFixed(1); put('path', { d, stroke: k.line, fill: 'none', opacity: .5 }) }
  t.notes.forEach(n => { const x = 12 + n.b / t.len * 172, y = mid(x) + (2 - (n.n - lo) / (hi - lo) * 4) * gap(x); put('ellipse', { cx: x.toFixed(1), cy: y.toFixed(1), rx: 3.1, ry: 2.3, transform: `rotate(-20 ${x.toFixed(1)} ${y.toFixed(1)})`, fill: k.line, stroke: 'none', opacity: done ? 1 : .32 }) }); return s;
}
const open = () => $('menu').style.display === 'block';
function menu(on) {
  const m = $('menu'); m.style.display = on ? 'block' : 'none'; pop(); if (!on) { $('scene').focus({ preventScroll: true }); return }
  audio(); const n = solved().length, l = $('list'), r = $('mrow'); l.innerHTML = r.innerHTML = ''; $('mh').textContent = T_('box'); $('credits').innerHTML = T_('credits');
  $('mtext').textContent = T_('about') + (n ? T_('written', n, LEVELS.length) : '');
  LEVELS.forEach((q, i) => { const e = btn(l, '', () => { menu(false); load(i) }), b = document.createElement('b'), t = document.createElement('span'), d = document.createElement('em'), o = document.createElement('i'), k = G.WORLD.LOOK[i], tune = strings(q, k, !!best[i]); b.textContent = ROMAN[i]; t.textContent = W(i).n; d.textContent = best[i] ? (R.golden(q, best[i], 99) ? '♪ ✓' : '✓') : '';
    e.style.setProperty('--bg', `linear-gradient(to top,${k.paper[2]},${k.paper[1]} 55%,${k.paper[0]})`); if (k.ink) e.style.setProperty('--on', k.ink); o.style.setProperty('--orb', k.orb[0]); o.style.left = 14 + k.orb[1] * 46 + '%'; e.append(o, tune, b, t, d); e.disabled = !q.free && i > seen && !best[i]; if (i === lv) e.setAttribute('aria-current', true) });
  if (n) btn(r, T_(n > LAST ? 'all' : 'some'), symphony, 'go'); if (n && dl) btn(r, T_('save'), keep); btn(r, SAY.lang === 'zh' ? 'English' : '中文', () => { speak(); menu(true) }); btn(r, T_('close'), () => menu(false)); (l.children[lv].disabled ? l.children[0] : l.children[lv]).focus({ preventScroll: true }); m.scrollTop = 0;
}
// The small sheet above the controls: a hint, or what one of you plays
let popFor = null;
function pop(kind, fill) { const p = $('pop'), same_ = kind && popFor === kind; popFor = same_ ? null : kind || null; p.innerHTML = ''; p.style.display = popFor ? 'block' : 'none'; p.className = popFor === 'hint' ? 'slim' : ''; $('bh').setAttribute('aria-expanded', popFor === 'hint'); if (popFor) fill(p) }
const para = (p, t) => { const e = document.createElement('p'); e.textContent = t; p.append(e) }, rowIn = p => { const r = document.createElement('div'); r.className = 'row'; p.append(r); return r };
function hint() {
  if (L().free || !playing()) return; settle(); pop('hint', p => { const n = hintAt[lv] || 0; msg = W().hint[Math.min(n, 1)]; ui(); const r = rowIn(p), more = v => { hintAt[lv] = v; popFor = null; hint() };
    if (n < 1) btn(r, T_('plan'), () => more(1)); else { btn(r, T_('thought'), () => more(0)); btn(r, T_(guide >= 0 ? 'hide' : 'steps'), () => { guide = guide >= 0 ? -1 : 1; pop(); if (guide >= 0) { msg = T_('follow'); ui() } }) } btn(r, T_('close'), () => { pop(); msg = ''; ui() }) });
}
function sheet(i) {
  pop('self' + i, p => { para(p, T_('plays', i + 1)); const r = rowIn(p); MUSIC.PLAY.forEach(k => btn(r, T_('long')[k], () => { const a = ins[lv] = ins[lv] || []; for (let j = 0; j < L().K; j++) a[j] = who(j); a[i] = k; save(); const I = MUSIC.INS[k], c = MUSIC.chordsOf(lv)[0]; [0, 1, 2].forEach(j => pluck(k, MUSIC.near(c.tri[j], I.base + 6 + j * 4), .55, .03 + j * .17)); if (mode === 'perf' && !L().free) play(); popFor = null; ui(); sheet(i) }).setAttribute('aria-pressed', who(i) === k));
    const s = rowIn(p); s.style.marginTop = '12px'; if (E[i] && E[i] !== cur && !(perf && L().free)) btn(s, T_('walk'), () => again(i), 'go'); btn(s, T_('close'), () => pop()) });
}
let nameKey = '';
function names() {
  const box = $('names'), key = [SAY.lang, lv, day, E.length, ci, ...E.map((_, i) => who(i))].join(); if (key === nameKey) return; nameKey = key; box.innerHTML = '';
  E.forEach((_, i) => { const b = document.createElement('button'), d = document.createElement('i'); d.style.setProperty('--c', day ? INK[i] : SCENE.LAMP[i]); b.append(d, `${i + 1} ${T_('short')[who(i)]}`); b.setAttribute('aria-label', T_('who', i + 1, T_('long')[who(i)])); if (i === ci) b.className = 'on'; b.onclick = () => { audio(); sheet(i) }; box.append(b) });
}
// All words that do not change while you play
function words() {
  document.documentElement.lang = SAY.lang; for (const [b, k] of [['bw', 'wait'], ['bu', 'undo'], ['be', 'rest'], ['bb', 'back'], ['bh', 'hint'], ['bp', 'perform']]) $(b).querySelector('span').textContent = T_(k);
  $('tb').textContent = T_(seen ? 'goon' : 'begin'); $('tl').textContent = T_('levels'); $('tag').textContent = T_('tag'); $('head').textContent = T_('head'); $('lang').textContent = SAY.lang === 'zh' ? 'English' : '中文'; $('lang').lang = SAY.lang === 'zh' ? 'en' : 'zh'; $('bl').setAttribute('aria-label', T_('levels')); $('bs').setAttribute('aria-label', T_(snd ? 'on' : 'off')); nameKey = '';
}
function speak() { tongue = SAY.lang === 'zh' ? 'en' : 'zh'; SAY.set(tongue); msg = ''; words(); save(); if (mode !== 'title') { ui(); cards() } }
function ui() {
  const w = mode === 'win' || mode === 'perf', F = L().free, big = mode === 'full'; $('num').textContent = big && road ? '' : ROMAN[lv]; $('ttl').textContent = big && road ? 'Everyone I was' : W().n;
  $('say').textContent = tuning ? T_('tuning') : big ? (perf ? road ? '' : T_('piece') : T_('end')) : w ? (F ? T_('own') : W().w + (R.golden(L(), E, 99) ? T_('golden') : '')) : msg || W().s;
  const n = cur ? cur.length - 1 : 0, p = playing(), l = L(); $('bw').disabled = !p || !cur; $('bu').disabled = !p || !cur || (!n && E.length < 2 && !old); $('be').disabled = !p || n < 1; $('bb').disabled = !p || (E.length < 2 && !old); $('bb').querySelector('span').textContent = T_(old ? 'keep' : 'back');
  $('be').classList.toggle('hot', !!cur && p && n > 0 && ([T_('first'), T_('homeOwe'), T_('homeNow')].includes(msg) || !R.afloat(l, E, ci, n))); $('bb').classList.toggle('hot', p && !cur && !F); $('bh').style.display = F ? 'none' : ''; $('bh').disabled = !p; $('bp').style.display = F ? '' : 'none'; $('bp').disabled = !p || !E.some(e => e.length > 1);
  $('panel').style.visibility = big ? 'hidden' : ''; $('score').setAttribute('aria-valuemax', l.T); names(); layout();
}

/* ---------- layout, timeline and marks ---------- */
const cv = $('scene'), ov = $('over'), sc = $('score'), g = ov.getContext('2d'), h = sc.getContext('2d'); let size = '', HEAD = 24, lane = 24; const INK = ['#c8741a', '#c43a6a', '#157f9c', '#6546c8', '#3f8a40'];
function fit(c, x) { const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, q = c.clientHeight; if (c.width !== Math.round(w * r) || c.height !== Math.round(q * r)) { c.width = Math.round(w * r); c.height = Math.round(q * r) } x.setTransform(r, 0, 0, r, 0, 0); return [w, q] }
function layout() {
  const side = innerHeight <= 520 && innerWidth >= 600; SCENE.words($(mode === 'title' ? 'tag' : 'say').getBoundingClientRect()); if (mode === 'title') { const b = innerWidth > innerHeight ? { top: innerHeight * .07, bottom: innerHeight * .04, left: innerWidth * .46 } : { top: $('tag').offsetTop + $('tag').offsetHeight + 12, bottom: innerHeight - $('tb').parentNode.offsetTop + 8 }, key = ['t', innerWidth, innerHeight, devicePixelRatio].join(); if (key !== size) { size = key; SCENE.resize(b) } return }
  const k = L().K; lane = k > 3 ? 23 : 27; if (side) lane = Math.min(lane, k > 3 ? 21 : 26); document.documentElement.style.setProperty('--lane', lane + 'px'); sc.style.height = HEAD + lane * k + 6 + 'px';
  const p = $('panel').getBoundingClientRect(), hd = document.querySelector('header').getBoundingClientRect(); document.documentElement.style.setProperty('--panel', (mode === 'full' ? 4 : p.height) + 'px');
  const b = side ? { top: Math.min(hd.bottom + 4, innerHeight * .34), bottom: 14, right: p.width } : { top: hd.bottom + 8, bottom: (mode === 'full' ? 70 : p.height) + 14, right: 0 }, key = [innerWidth, innerHeight, devicePixelRatio, Math.round(b.top / 24), Math.round(b.bottom), b.right, lv, !!road].join(); if (key !== size) { size = key; SCENE.resize(b) }
}
const X0 = 8, colW = () => (sc.clientWidth - 2 * X0) / (L().T + 1), tx = t => X0 + (t + .5) * colW();
// The score: one line for everyone, one bead for every note
function score() {
  const [w, q] = fit(sc, h), l = L(), T = l.T, cw = colW(), n = Math.min(T, Math.round(vt)), mid = HEAD - 9, ink = day ? '74,44,20' : '255,255,255', gold = day ? '150,96,34' : '251,222,170'; h.clearRect(0, 0, w, q); h.font = '400 13px ' + FONT; h.textAlign = 'center'; h.textBaseline = 'middle';
  const px = tx(Math.max(0, Math.min(T, vt))), beam = h.createLinearGradient(0, HEAD, 0, q); beam.addColorStop(0, `rgba(${gold},${day ? .3 : .26})`); beam.addColorStop(1, `rgba(${gold},.05)`); h.fillStyle = beam; h.beginPath(); h.roundRect(px - cw / 2, HEAD, cw, q - HEAD - 2, 5); h.fill();
  for (let t = 1; t <= T; t++) { h.fillStyle = `rgba(${gold},${t % 4 ? .09 : .2})`; h.fillRect(Math.round(tx(t)) - .5, HEAD + 3, 1, q - HEAD - 8); if (cw < 17 && t % 2 && t !== n) continue; h.fillStyle = `rgba(${ink},${t === n ? 1 : .5})`; h.fillText(t, tx(t), mid - 1) }
  for (let i = 0; i < l.K; i++) { const y = Math.round(HEAD + lane * (i + .5)) + .5, e = E[i]; h.strokeStyle = `rgba(${gold},${e ? .5 : .24})`; h.lineWidth = 1; h.beginPath(); h.moveTo(X0, y); h.lineTo(w - X0, y); h.stroke(); if (!e) continue;
    const c = day ? INK[i] : SCENE.LAMP[i], H = p => y - (MUSIC.rise(l, p) - 6) / 6 * (lane / 2 - 6), end = e === cur ? e.length - 1 : T;
    // where this one keeps a plate down
    for (let t = 1; t <= end; t++) { const k = tile(l, ...at(e, t)); if (k && 'abc'.includes(k)) { h.fillStyle = SCENE.SIGN[k]; h.globalAlpha = .75; h.beginPath(); h.roundRect(tx(t) - cw / 2 + .5, y + lane / 2 - 3.5, cw - 1, 2, 1); h.fill(); h.globalAlpha = 1 } }
    h.strokeStyle = c; h.globalAlpha = .45; h.lineWidth = 1.4; h.lineJoin = 'round'; h.beginPath(); h.moveTo(tx(0), H(e[0])); for (let t = 1; t < e.length; t++) h.lineTo(tx(t), H(e[t])); h.stroke(); h.globalAlpha = 1; h.fillStyle = c;
    for (let t = 1; t < e.length; t++) if (!same(e[t], e[t - 1])) { const now = t === n; if (now && !day) { h.shadowColor = c; h.shadowBlur = 12 } h.beginPath(); h.ellipse(tx(t), H(e[t]), now ? 5.6 : 4, now ? 4.1 : 2.9, -.42, 0, 7); h.fill(); h.shadowBlur = 0 } }
  R.passes(l, E, cur).concat(R.sunk(l, E)).filter(o => !o.ok).forEach(o => { h.strokeStyle = day ? INK[o.i] : SCENE.LAMP[o.i]; h.lineWidth = 1.6; h.beginPath(); h.arc(tx(o.t), mid - 1, 9.5, 0, 7); h.stroke() });
  h.strokeStyle = day ? '#a8661c' : '#ffdf9f'; h.lineWidth = 1.5; h.beginPath(); h.moveTo(px, HEAD - 1); h.lineTo(px, q - 2); h.stroke(); h.fillStyle = h.strokeStyle; h.beginPath(); h.moveTo(px, HEAD - 5); h.lineTo(px + 4, HEAD); h.lineTo(px, HEAD + 5); h.lineTo(px - 4, HEAD); h.fill(); sc.setAttribute('aria-valuenow', n);
}
function marks(t) {
  const [w, q] = fit(ov, g), l = L(); g.clearRect(0, 0, w, q); g.textAlign = 'center'; g.textBaseline = 'middle'; if (!playing() || introAt) return;
  if (guide >= 0 && cur && l.way && l.way[ci]) { // the steps of one solution, for whoever walks now
    const p = R.walk(l, l.way[ci]), on = {}; p.forEach((c, k) => { if (k) (on[c] = on[c] || []).push(k) }); g.strokeStyle = SCENE.LAMP[ci]; g.lineWidth = 2.5; g.setLineDash([2, 7]); g.lineCap = 'round'; g.globalAlpha = .9; g.beginPath(); p.forEach((c, k) => { const s = SCENE.spot(c, .03); k ? g.lineTo(...s) : g.moveTo(...s) }); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.font = '600 15px ' + FONT;
    for (const k in on) { const a = on[k], parts = []; a.forEach(v => { const z = parts[parts.length - 1]; if (z && z[1] === v - 1) z[1] = v; else parts.push([v, v]) }); const s = parts.map(z => z[0] === z[1] ? z[0] : z[0] + '–' + z[1]).join(' · '), [x, y] = SCENE.spot(k.split(',').map(Number), .03), m = g.measureText(s).width / 2 + 8; g.fillStyle = a.includes(cur.length) ? '#f8d08a' : 'rgba(8,9,28,.84)'; g.beginPath(); g.roundRect(x - m, y - 11, m * 2, 22, 11); g.fill(); g.fillStyle = a.includes(cur.length) ? '#2b1c10' : '#fff'; g.fillText(s, x, y + .5) } }
  R.passes(l, E, cur).filter(o => !o.ok).forEach(o => { const [x, y] = SCENE.spot(o.p, 2.32), r = 14 * (1 + (calm ? 0 : .06 * Math.sin(t * 5))); g.fillStyle = 'rgba(8,9,28,.88)'; g.strokeStyle = SCENE.LAMP[o.i]; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '600 15.5px ' + FONT; g.fillText(o.t, x, y + .5) });
  // where you can go first, until you have found out: arrows for a keyboard, soft rings for a finger
  if (!lv && E.length === 1 && cur && (cur.length === 1 || usedKeys < 3)) { const p = cur[cur.length - 1], fine = matchMedia('(pointer:fine)').matches; if (fine || cur.length === 1) for (const d of [[1, 0], [0, 1]]) { const c = [p[0] + d[0], p[1] + d[1]]; if (tile(l, ...c) === null) continue; const [x, y] = SCENE.spot(c, .03);
      if (fine) { const [u, v] = SCENE.way(d), k = calm ? 0 : 3 * Math.sin(t * 3.2); g.save(); g.translate(x + u * k, y + v * k); g.rotate(Math.atan2(v, u)); g.strokeStyle = '#ffe9c2'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.shadowColor = 'rgba(4,6,24,.9)'; g.shadowBlur = 8; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.moveTo(5, -7); g.lineTo(12, 0); g.lineTo(5, 7); g.stroke(); g.restore() } else { const k = (t * .7) % 1; g.strokeStyle = `rgba(255,232,180,${.9 * (1 - k)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 8 + 16 * k, (8 + 16 * k) * .58, 0, 0, 7); g.stroke() } } }
}

/* ---------- the clock ---------- */
let last = 0, heard = -1;
function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - last); last = t; shake = Math.max(0, shake - dt * 4); const T = L().T, now = cur ? cur.length - 1 : T; if (introAt && ms > introAt) settle();
  if (perf) run();
  else if (mode === 'title' || road) vt += dt * 1.15;
  else if (scrub !== null) { vt += (scrub - vt) * (calm ? 1 : Math.min(1, dt * 16)); const n = Math.round(scrub); if (n !== heard) { heard = n; if (n > 0) hear(n, true) } }
  else if (mode === 'rew') { vt -= dt * T / (calm ? .05 : .85); if (vt <= 0) { vt = 0; if (cur) { mode = 'play'; ui() } else mode = 'play' } }
  else if (mode === 'play') { if (cur) { const d = now - vt; vt = calm ? now : Math.abs(d) < .01 ? now : vt + Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(4.4, Math.abs(d) * 7)); if (plan.length && performance.now() - stepAt > Math.min(.4, L().sec) * 1000) act(plan.shift()) } else { vt += dt * 3; if (vt > T + 3) vt = 0 } }
  else if (mode === 'win' && vt < T + 2) vt = Math.min(T + 2, vt + dt * 7);
  idle(); flush(); bed(t); SCENE.draw(road ? { t, dt, road: road.list, once: road.once, gild: road.gild, vt, E: [], late: false } : { t, dt, E, vt, cur, shake, late: !!perf, loop: !!perf && perf.loop, lap: perf ? perf.lap : 0, mark: playing() }); if (mode !== 'full' && mode !== 'title') score(); marks(t); requestAnimationFrame(frame);
}

/* ---------- input ---------- */
const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
addEventListener('keydown', e => {
  if (open()) { if (e.key === 'Escape') menu(false); return } if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, b = document.activeElement?.tagName === 'BUTTON';
  if (mode === 'title') { if (k === 'Enter' && !b) start(); return }
  if (k === 'Escape') return pop(); if (document.activeElement === sc && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); return look(Math.max(0, Math.min(L().T, Math.round(scrub ?? vt) + (k === 'ArrowLeft' ? -1 : 1)))) }
  if (DIR[k]) { e.preventDefault(); if (e.repeat && performance.now() - stepAt < 210) return; plan = []; usedKeys++; act(DIR[k]) }
  else if (k === ' ') { if (b) return; e.preventDefault(); if (!e.repeat) { plan = []; act(null) } } else if (e.repeat) return; else if (k === 'z') undo(); else if (k === 'x') back(); else if (k === 'h') { if (playing()) hint() } else if (k === 'Enter' && !b) { e.preventDefault(); rest() }
});
// Tap a tile to walk there, or swipe along one of the two directions of the floor
let dn = null; cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; audio() }); cv.addEventListener('pointercancel', () => dn = null);
cv.addEventListener('pointerup', e => {
  if (!dn) return; const x = e.clientX - dn[0], y = e.clientY - dn[1], r = Math.hypot(x, y); dn = null; if (popFor) return pop(); if (!playing() || !cur) return;
  if (r < 14) return go(SCENE.pick(e.clientX, e.clientY)); plan = []; const p = cur[cur.length - 1]; let top = null;
  for (const d of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const [a, b] = SCENE.way(d), v = (x * a + y * b) / r + (tile(L(), p[0] + d[0], p[1] + d[1]) !== null ? .3 : 0); if (!top || v > top[1]) top = [d, v] } act(top[0]);
});
// Drag the timeline like the crank of a music box. Let go, and time returns to where you are.
function look(t) { if (!playing() && mode !== 'win') return; plan = []; if (mode === 'rew') mode = 'play'; busy(); scrub = t }
const timeAt = e => Math.max(0, Math.min(L().T, (e.clientX - sc.getBoundingClientRect().left - X0) / colW() - .5));
sc.addEventListener('pointerdown', e => { audio(); pop(); if (perf && mode === 'perf' && !L().free) { perf = null; hush(); mode = 'win'; ui(); cards() } heard = -1; sc.setPointerCapture(e.pointerId); look(timeAt(e)) });
sc.addEventListener('pointermove', e => { if (scrub !== null && sc.hasPointerCapture(e.pointerId)) look(timeAt(e)) });
for (const k of ['pointerup', 'pointercancel']) sc.addEventListener(k, () => { if (mode !== 'win') scrub = null; else { vt = scrub ?? vt; scrub = null } }); sc.addEventListener('blur', () => { if (mode !== 'win') scrub = null });
const tap = (i, f) => $(i).addEventListener('click', () => { audio(); f(); cv.focus({ preventScroll: true }) });
tap('bw', () => { plan = []; act(null) }); tap('bu', undo); tap('be', rest); tap('bb', back); tap('bh', hint); tap('bp', perform); tap('tb', start); $('tl').onclick = $('bl').onclick = () => menu(true); $('lang').onclick = speak;
tap('bs', () => { snd = !snd; if (live) live.out.gain.value = snd ? 1 : 0; $('bs').setAttribute('aria-label', T_(snd ? 'on' : 'off')); $('bs').setAttribute('aria-pressed', snd) });
addEventListener('resize', () => { size = ''; layout() }); document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? mode !== 'full' && mode !== 'perf' && ac.suspend() : ac.resume() });
addEventListener('load', () => MUSIC.load()); document.fonts?.ready.then(() => { size = ''; layout() });

/* ---------- begin ---------- */
restore(); words();
if (!SCENE.init(cv, calm)) { page.classList.remove('title'); $('say').textContent = T_('webgl'); $('panel').style.display = 'none' } else {
  const d = window.claude?.hot?.data; if (d) load(d.lv ?? lv, true); else title(); if (d?.E && d.cur >= 0) { E = d.E; ci = d.cur; cur = E[ci]; ui() } window.claude?.hot?.snapshot?.(() => mode === 'title' ? null : { lv, E, cur: ci }); requestAnimationFrame(frame);
}
// for the tests in tests/
window.__g = { act, rest, again, load, go, look, symphony, solved, title, speak, settle, set: b => { best = b; seen = LAST }, st: () => ({ lv, mode, msg, vt, n: E.length, ci, t: cur ? cur.length - 1 : -1, seen, playing: !!perf, road: !!road, loaded: MUSIC.loaded(), ac: ac && ac.state, bed: bedKey }), song: () => song, jump: b => { if (perf && song) { const t = song.tm(b); perf.t0 -= t; while (perf.i < song.ev.length && song.ev[perf.i].t < t) perf.i++ } }, selves: () => E, who };
})(window);
