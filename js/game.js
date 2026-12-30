// The game itself: walking, resting, time, the controls and the words.
(function (G) {
const { LEVELS, STAGE, ROMAN, PARTS, TURNED, MUSIC, SCENE } = G, R = G.RULES, { same, at, tile } = R, $ = i => document.getElementById(i);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, KEY = 'everyone-i-was', LAST = STAGE - 1;
const SHORT = { harp: 'Harp', glock: 'Glock', marimba: 'Marimba', violin: 'Violins', cello: 'Cellos' };

/* ---------- state ---------- */
// E: every self, in the order they were born. cur is the one walking, and also sits in E[ci].
// mode: play, rew (time runs back), perf (a passage is played), win, full (the whole piece)
let lv = 0, E = [], ci = 0, cur = null, old = null, vt = 0, mode = 'play', msg = '', shake = 0, best = {}, seen = 0, ins = {}, snd = true;
let song = null, perf = null, plan = [], stepAt = 0, scrub = null, idleAt = 0, hintAt = {}, guide = -1, usedKeys = 0, dl = null;
const L = () => LEVELS[lv], who = (i, l = lv) => { const k = ins[l] && ins[l][i]; return MUSIC.PLAY.includes(k) ? k : PARTS[l][i] || 'harp' };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, best, lv, seen, ins })) } catch (e) {} };
const full = p => Array.from({ length: L().T + 1 }, (_, t) => at(p, t));
function restore() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}'); lv = Math.min(Math.max(0, o.lv | 0), STAGE); seen = o.seen | 0; ins = o.v === 2 && o.ins || {};
    for (const [k, e] of Object.entries(o.best || {})) { const l = LEVELS[k]; if (!l || !Array.isArray(e)) continue;
      // before version 2, some levels were stored the other way up
      const E2 = !o.v && TURNED.includes(+k) ? e.map(p => p.map(([x, y]) => [x, l.m.length - 1 - y])) : e;
      if (E2.every(p => p.length === l.T + 1 && p.every(q => tile(l, ...q) !== null)) && (l.free || R.won(l, E2))) best[k] = E2 }
  } catch (e) {}
}

/* ---------- sound ---------- */
let ac = null, live = null, group = null, bus = null, tuning = false;
function audio() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); live = MUSIC.rig(ac); live.out.gain.value = snd ? 1 : 0; group = live.group(); MUSIC.load() } catch (e) { ac = null }
}
const soon = () => ac.currentTime + .005;
const pluck = (k, n, g, d = 0) => { if (ac) live.note(group, { k, n, g }, soon() + d) };
function hear(n, only) { if (ac) MUSIC.stepNotes(lv, E, i => who(i), n).forEach(e => { const mine = e.i === undefined || E[e.i] === cur; live.note(group, { ...e, g: e.g * (only ? .6 : mine ? 1 : .5) }, soon() + e.d + (mine ? 0 : .012)) }) }
const chime = () => { const c = MUSIC.chordsOf(lv)[0]; c.tri.concat(c.tri.map(z => z + 12)).forEach((pc, j) => pluck('harp', MUSIC.near(pc % 12, 62) + (j > 2 ? 12 : 0), .3, .1 + j * .07)); pluck('fx', 'BellTree', .16, .15) };
const thud = () => { pluck('cello', 38, .2); pluck('marimba', 45, .14) };
function hush() { if (bus) bus.stop(); bus = null }
// While you think, the box lets go of a single quiet note now and then.
function idle() {
  if (!ac || ac.state !== 'running' || mode !== 'play' || scrub !== null || document.hidden || ac.currentTime < idleAt) return;
  const c = MUSIC.chordsOf(lv)[Math.random() * 2 | 0], k = Math.random() < .6 ? 'harp' : 'glock'; pluck(k, MUSIC.near(c.arp[Math.random() * c.arp.length | 0], k === 'harp' ? 62 + Math.random() * 12 : 88), k === 'harp' ? .12 : .08); idleAt = ac.currentTime + 2.6 + Math.random() * 3.4;
}
const busy = (s = 5) => { if (ac) idleAt = ac.currentTime + s };

/* ---------- walking ---------- */
function load(n, keep) {
  lv = n; E = [[R.start(L())]]; ci = 0; cur = E[0]; old = null; vt = 0; mode = 'play'; perf = null; msg = ''; plan = []; scrub = null; guide = -1; hush(); pop(); if (!keep) save();
  dress(); cards(); ui(); busy(3);
}
function dress(quick) { const look = SCENE.level(L(), quick); const r = document.documentElement.style; r.setProperty('--ink', look.ink || '#fff'); r.setProperty('--glass', look.glass || 'rgba(18,13,46,.58)'); document.querySelector('meta[name=theme-color]').content = look.sky[0]; layout() }
const nudge = m => { shake = 1; plan = []; thud(); if (m) msg = m; ui() };
const playing = () => mode === 'play' || mode === 'rew';
function act(d) {
  if (open() || !playing() || !cur) return; audio(); busy(); if (mode === 'rew') { vt = 0; mode = 'play' } scrub = null; pop();
  const l = L(), n = cur.length - 1, p = cur[n]; if (n >= l.T) return; let q = p; msg = '';
  if (d) {
    q = [p[0] + d[0], p[1] + d[1]]; const c = tile(l, ...q), why = R.ground(l, p, q);
    if (why) return nudge(why === 'climb' ? 'Too high to climb back up.' : why === 'ledge' ? 'From a ledge you can only go down.' : '');
    if (!R.afloat(l, E, ci, n)) return nudge('This one can’t climb out. Let them rest here, and cross as the next you.');
    if (R.isGate(c) && !l.all) { cur.push(p); const ok = R.opened(l, E, c, n + 1, { cur, lim: ci }), later = R.opened(l, E, c, n + 1, { cur }); cur.pop();
      if (!ok) return nudge(later ? 'Whoever holds this gate came after you. Only those who came before can help.' : 'Closed. Someone has to be on the matching plate as you step through.') }
  }
  cur.push(q); stepAt = performance.now(); const c = tile(l, ...q), t = n + 1; hear(t);
  if (c === 'n' && !same(p, q) && !E.some(e => e !== cur && R.golden(l, [e], t))) chime();
  if (R.struck(l, E, t)) msg = 'Together! The bell gate is open for good.';
  else if (d && R.isGate(c) && !R.opened(l, E, c, t, { cur })) msg = c === 'E' ? `A promise. The bells must have rung together by step ${t}.` : `A promise. Someone has to hold this gate at step ${t}.`;
  if (!lv && E.length === 1 && c === 'a') msg = 'The gate is open. Rest here, and the next you begins.';
  if (R.won(l, E, cur)) return win();
  if (l.all && c === 'G') msg = R.passes(l, E, cur).some(o => !o.ok) ? 'Home, on a promise. Rest here, then go and keep it.' : 'Home. Rest here, then bring the others.';
  if (t >= l.T) { const w = cur; setTimeout(() => { if (cur === w && cur.length > l.T) rest() }, calm ? 0 : 420) } ui();
}
// Someone new, or nobody if everyone has already walked
function next() {
  old = null; if (E.length < L().K) { ci = E.length; cur = [R.start(L())]; E.push(cur) } else { ci = -1; cur = null }
}
function rest() {
  if (!playing() || !cur || cur.length < 2) return; plan = []; audio(); busy(); vt = Math.max(vt, cur.length - 1); cur = null; ci = -1;
  if (R.won(L(), E)) return win();
  msg = ''; mode = 'rew'; next();
  if (!cur) { const o = R.passes(L(), E).find(o => !o.ok), s = R.sunk(L(), E)[0], more = ' Take one back, or choose someone below to walk again.';
    msg = L().free ? 'The stage is full. Perform it, or choose someone below to walk again.' : (o ? `Nobody held the gate at step ${o.t}.` : s ? `Nobody was in the water to cross over at step ${s.t}.` : L().all ? 'Not everyone made it.' : 'That was the last of you for now.') + more }
  ui();
}
function undo() { if (!playing() || !cur) return; plan = []; mode = 'play'; msg = ''; if (cur.length > 1) { cur.pop(); vt = Math.min(vt, cur.length - 1); ui() } else back() }
function back() {
  if (!playing()) return; plan = [];
  if (old) { E[ci] = old; next(); msg = '' }                              // changed your mind: they walk as they did before
  else { if (cur) { if (E.length < 2) return; E.pop() } E.pop(); next(); msg = '' }
  mode = 'rew'; ui();
}
// Walk one of the old selves again, while everyone else repeats what they did.
function again(i) {
  if (!E[i] || E[i] === cur || mode === 'full') return; hush(); perf = null; pop(); audio(); E = E.slice();      // the finished version stays as it is
  if (old) E[ci] = old; else if (cur && cur.length < 2) E.pop();
  vt = Math.min(vt, L().T); old = E[i]; ci = i; cur = E[i] = [R.start(L())]; plan = []; mode = 'rew'; msg = `You are number ${i + 1} again. The others repeat what they did.`; cards(); ui();
}
function win() { E = E.map(full); cur = null; ci = -1; old = null; plan = []; best[lv] = E; seen = Math.max(seen, lv + 1); save(); mode = 'win'; msg = ''; pop(); chime(); setTimeout(() => { if (mode === 'win' && !perf && best[lv] === E) play() }, calm ? 300 : 1300); ui() }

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
  const way = route(goal); if (!way) { audio(); return nudge('There is no open way there from here.') } plan = way.slice(1); act(way[0]);
}

/* ---------- performance ---------- */
const solved = () => LEVELS.map((_, l) => l).filter(l => best[l]).map(l => ({ l, E: best[l] })).sort((a, b) => MUSIC.order(a.l) - MUSIC.order(b.l));
async function begin(make, m, then) {
  hush(); audio(); mode = m; msg = ''; const token = perf = { then, i: 0, t0: Infinity }; cards(); ui();
  if (!MUSIC.loaded()) { tuning = true; ui(); await MUSIC.load(); tuning = false; ui() } if (perf !== token) return;
  song = make(); bus = ac ? live.group() : null; const real = ac && ac.state === 'running'; token.wall = !real; token.t0 = (real ? ac.currentTime : performance.now() / 1000) + .55;
}
function run() {
  if (perf.t0 === Infinity) return; const on = ac && ac.state === 'running'; if (perf.wall && on) { perf.t0 += ac.currentTime - performance.now() / 1000; perf.wall = false }
  const n = (perf.wall ? performance.now() / 1000 : ac.currentTime) - perf.t0, S = song;
  if (!perf.wall) while (perf.i < S.ev.length && S.ev[perf.i].t < n + .3) { const e = S.ev[perf.i++], t = perf.t0 + e.t; if (t > ac.currentTime - .06) live.note(bus, e, Math.max(t, ac.currentTime)) }
  const b = S.beat(n), g = [...S.segs].reverse().find(z => z.b <= b + .5) || S.segs[0], in_ = b - g.b;
  if (mode === 'full' && g.l !== lv) { lv = g.l; E = best[lv]; dress(true); ui() }
  // the first note belongs to the first step, so the picture runs one step ahead of the beat
  vt = g.T ? Math.max(0, 1 + (in_ < g.T ? in_ : in_ - g.T)) : g.end ? L().T + Math.min(1.9, 1 + Math.max(0, in_)) : 0; perf.loop = g.T && in_ < g.T;
  if (n > S.dur) { const f = perf.then; perf = null; bus = null; vt = L().T + 2; f() }
}
const play = () => begin(() => MUSIC.compose([{ l: lv, E }], false, who), 'perf', () => { mode = 'win'; ui(); cards() });
function perform() { const mine = E.filter(p => p !== cur || p.length > 1).map(full); if (!mine.length) return; best[STAGE] = mine; save(); const keep = { E, ci, cur, old }; E = mine; cur = null; ci = -1; begin(() => MUSIC.compose([{ l: STAGE, E: mine }], false, who), 'perf', () => { ({ E, ci, cur, old } = keep); mode = 'play'; vt = 0; ui(); cards() }); perf.undo = keep }
function symphony() { const s = solved(); if (!s.length) return; menu(false); audio(); lv = s[0].l; E = s[0].E; cur = null; ci = -1; old = null; plan = []; vt = 0; pop(); dress(); begin(() => MUSIC.compose(s, true, who), 'full', () => { ui(); cards() }) }
function leave() { perf = null; hush(); load(Math.min(seen, LAST)) }
function halt() { const k = perf && perf.undo; perf = null; hush(); if (mode === 'full') return leave(); if (k) ({ E, ci, cur, old } = k); mode = 'play'; vt = 0; ui(); cards() }
// Outside claude.ai there is no download service, so the browser saves the file itself.
if (!window.claude) dl = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) } };
window.claude?.use?.('downloads').then(d => { dl = d; cards(); if (open()) menu(true) }).catch(() => {});
async function keep(b) { const t = b.textContent; b.disabled = true; b.textContent = 'Recording…'; try { const data = await MUSIC.wav(MUSIC.compose(solved(), true, who)); await dl.save({ filename: 'Everyone I was.wav', data }); b.textContent = t } catch (e) { b.textContent = 'Not saved. Try again' } b.disabled = false }

/* ---------- controls ---------- */
function btn(box, t, f, cls) { const e = document.createElement('button'); e.textContent = t; if (cls) e.className = cls; e.onclick = () => { audio(); f(e) }; box.append(e); return e }
function cards() {
  const c = $('card'), n = solved().length; c.style.display = 'none'; c.innerHTML = '';
  if (perf && (mode === 'full' || L().free)) { c.style.display = 'flex'; btn(c, 'Stop', halt); return }
  if (mode === 'full') { btn(c, 'Play it again', symphony, 'go'); if (dl) btn(c, 'Save as audio file', keep); btn(c, 'Back to the game', leave); c.style.display = 'flex'; return }
  if (mode !== 'win' && mode !== 'perf') return;
  btn(c, lv < LAST ? 'Keep going' : 'To the open stage', () => load(lv < LAST ? lv + 1 : STAGE), 'go'); if (n > 1) btn(c, n > LAST ? 'Play the whole piece' : 'Play all of it so far', symphony); if (mode === 'win') btn(c, 'Hear it again', play); btn(c, 'Another way through', () => load(lv));
  c.style.display = 'flex'; if (mode === 'win' && !calm) c.querySelector('button').focus({ preventScroll: true });
}
const open = () => $('menu').style.display === 'block';
function menu(on) {
  const m = $('menu'); m.style.display = on ? 'block' : 'none'; pop(); if (!on) { $('scene').focus({ preventScroll: true }); return }
  audio(); const n = solved().length, l = $('list'), r = $('mrow'); l.innerHTML = r.innerHTML = '';
  $('mtext').textContent = 'Each level you solve adds a passage, played by the instruments you choose.' + (n ? ` ${n} of ${LEVELS.length} written.` : '');
  LEVELS.forEach((q, i) => { const e = btn(l, '', () => { menu(false); load(i) }), b = document.createElement('b'), t = document.createElement('span'), d = document.createElement('em'); b.textContent = ROMAN[i]; t.textContent = q.n; d.textContent = best[i] ? (R.golden(q, best[i], 99) ? '♪ ✓' : '✓') : ''; e.append(b, t, d); e.disabled = !q.free && i > seen && !best[i] });
  if (n) btn(r, n > LAST ? 'Play the whole piece' : 'Play all of it so far', symphony, 'go'); if (n && dl) btn(r, 'Save as audio file', keep); btn(r, 'Back', () => menu(false)); (l.children[lv].disabled ? l.children[0] : l.children[lv]).focus({ preventScroll: true }); m.scrollTop = 0;
}
// The small sheet above the controls: a hint, or what one of you plays
let popFor = null;
function pop(kind, fill) { const p = $('pop'), same_ = kind && popFor === kind; popFor = same_ ? null : kind || null; p.innerHTML = ''; p.style.display = popFor ? 'block' : 'none'; p.className = popFor === 'hint' ? 'slim' : ''; $('bh').setAttribute('aria-expanded', popFor === 'hint'); if (popFor) fill(p) }
const para = (p, t) => { const e = document.createElement('p'); e.textContent = t; p.append(e) }, rowIn = p => { const r = document.createElement('div'); r.className = 'row'; p.append(r); return r };
function hint() {
  if (L().free || !playing()) return; pop('hint', p => { const n = hintAt[lv] || 0; msg = L().hint[Math.min(n, 1)]; ui(); const r = rowIn(p), more = v => { hintAt[lv] = v; popFor = null; hint() };
    if (n < 1) btn(r, 'Tell me the plan', () => more(1)); else { btn(r, 'Just a thought', () => more(0)); btn(r, guide >= 0 ? 'Hide the steps' : 'Show the steps', () => { guide = guide >= 0 ? -1 : 1; pop(); if (guide >= 0) { msg = 'Follow the numbers. They count on everyone before you having walked theirs.'; ui() } }) } btn(r, 'Close', () => { pop(); msg = ''; ui() }) });
}
function sheet(i) {
  pop('self' + i, p => { para(p, `Number ${i + 1} plays`); const r = rowIn(p); MUSIC.PLAY.forEach(k => btn(r, MUSIC.INS[k].name, () => { const a = ins[lv] = ins[lv] || []; for (let j = 0; j < L().K; j++) a[j] = who(j); a[i] = k; save(); const I = MUSIC.INS[k], c = MUSIC.chordsOf(lv)[0]; [0, 1, 2].forEach(j => pluck(k, MUSIC.near(c.tri[j], I.base + 6 + j * 4), .55, .03 + j * .17)); if (mode === 'perf' && !L().free) play(); popFor = null; ui(); sheet(i) }).setAttribute('aria-pressed', who(i) === k));
    const s = rowIn(p); s.style.marginTop = '12px'; if (E[i] && E[i] !== cur && !(perf && L().free)) btn(s, 'Walk this one again', () => again(i), 'go'); btn(s, 'Close', () => pop()) });
}
let nameKey = '';
function names() {
  const box = $('names'), key = [lv, E.length, ci, ...E.map((_, i) => who(i))].join(); if (key === nameKey) return; nameKey = key; box.innerHTML = '';
  E.forEach((_, i) => { const b = document.createElement('button'), d = document.createElement('i'); d.style.setProperty('--c', SCENE.LAMP[i]); b.append(d, `${i + 1} ${SHORT[who(i)]}`); b.setAttribute('aria-label', `Number ${i + 1}, ${MUSIC.INS[who(i)].name}. Change instrument or walk again`); if (i === ci) b.className = 'on'; b.onclick = () => { audio(); sheet(i) }; box.append(b) });
}
function ui() {
  const w = mode === 'win' || mode === 'perf', F = L().free, big = mode === 'full'; $('num').textContent = big && !perf ? '' : ROMAN[lv]; $('ttl').textContent = big && !perf ? 'Everyone I was' : L().n;
  $('say').textContent = tuning ? 'Tuning the instruments…' : big ? (perf ? 'A piece by all of you.' : 'Every part of that music was you, walking toward something or holding it open for someone who had not arrived yet.') : w ? (F ? 'Your own piece.' : L().w + (R.golden(L(), E, 99) ? ' You found the golden note, so the harp joins in.' : '')) : msg || L().s;
  const n = cur ? cur.length - 1 : 0, p = playing(), l = L(); $('bw').disabled = !p || !cur; $('bu').disabled = !p || !cur || (!n && E.length < 2 && !old); $('be').disabled = !p || n < 1; $('bb').disabled = !p || (E.length < 2 && !old); $('bb').firstChild.data = old ? 'Leave as it was' : 'Take one back';
  $('be').classList.toggle('hot', p && n > 0 && (/[Rr]est here/.test(msg) || !R.afloat(l, E, ci, n))); $('bb').classList.toggle('hot', p && !cur && !F); $('bh').style.display = F ? 'none' : ''; $('bh').disabled = !p; $('bp').style.display = F ? '' : 'none'; $('bp').disabled = !p || !E.some(e => e.length > 1);
  $('panel').style.visibility = big ? 'hidden' : ''; $('score').setAttribute('aria-valuemax', l.T); names(); layout();
}

/* ---------- layout, timeline and marks ---------- */
const cv = $('scene'), ov = $('over'), sc = $('score'), g = ov.getContext('2d'), h = sc.getContext('2d'); let size = '', HEAD = 20, lane = 24;
function fit(c, x) { const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, q = c.clientHeight; if (c.width !== Math.round(w * r) || c.height !== Math.round(q * r)) { c.width = Math.round(w * r); c.height = Math.round(q * r) } x.setTransform(r, 0, 0, r, 0, 0); return [w, q] }
function layout() {
  const k = L().K, side = innerHeight <= 520 && innerWidth >= 600; lane = k > 3 ? 24 : 28; if (side) lane = Math.min(lane, k > 3 ? 21 : 26); document.documentElement.style.setProperty('--lane', lane + 'px'); sc.style.height = HEAD + lane * k + 4 + 'px';
  const p = $('panel').getBoundingClientRect(), hd = document.querySelector('header').getBoundingClientRect(); document.documentElement.style.setProperty('--panel', (mode === 'full' ? 4 : p.height) + 'px');
  const b = side ? { top: Math.min(hd.bottom + 4, innerHeight * .34), bottom: 14, right: p.width } : { top: hd.bottom + 8, bottom: (mode === 'full' ? 70 : p.height) + 12, right: 0 }, key = [innerWidth, innerHeight, devicePixelRatio, Math.round(b.top / 24), Math.round(b.bottom), b.right, lv].join(); if (key !== size) { size = key; SCENE.resize(b) }
}
const X0 = 8, colW = () => (sc.clientWidth - 2 * X0) / (L().T + 1), tx = t => X0 + (t + .5) * colW();
function score() {
  const [w, q] = fit(sc, h), l = L(), T = l.T, cw = colW(), n = Math.min(T, Math.round(vt)); h.clearRect(0, 0, w, q); h.font = "400 13px 'Josefin Sans',Futura,sans-serif"; h.textAlign = 'center'; h.textBaseline = 'middle';
  const px = tx(Math.max(0, Math.min(T, vt))); h.fillStyle = 'rgba(255,255,255,.16)'; h.beginPath(); h.roundRect(px - cw / 2, 0, cw, q, 7); h.fill();
  for (let t = 1; t <= T; t++) { if (cw < 17 && t % 2 && t !== n) continue; h.fillStyle = t === n ? '#fff' : 'rgba(255,255,255,.6)'; h.fillText(t, tx(t), 11) }
  for (let i = 0; i < l.K; i++) { const y = HEAD + lane * (i + .5), e = E[i]; h.strokeStyle = 'rgba(255,255,255,.13)'; h.lineWidth = 1; h.beginPath(); h.moveTo(X0, y); h.lineTo(w - X0, y); h.stroke(); if (!e) continue;
    const c = SCENE.LAMP[i], H = p => y - (MUSIC.rise(l, p) - 6) / 6 * (lane / 2 - 6), end = e === cur ? e.length - 1 : T;
    // where this one keeps a plate down
    for (let t = 1; t <= end; t++) { const k = tile(l, ...at(e, t)); if (k && 'abc'.includes(k)) { h.fillStyle = SCENE.SIGN[k]; h.globalAlpha = .55; h.fillRect(tx(t) - cw / 2 + .5, y + lane / 2 - 4, cw - 1, 3); h.globalAlpha = 1 } }
    h.strokeStyle = c; h.globalAlpha = .45; h.lineWidth = 1.5; h.beginPath(); h.moveTo(tx(0), H(e[0])); for (let t = 1; t < e.length; t++) h.lineTo(tx(t), H(e[t])); h.stroke(); h.globalAlpha = 1; h.fillStyle = c;
    for (let t = 1; t < e.length; t++) if (!same(e[t], e[t - 1])) { h.beginPath(); h.arc(tx(t), H(e[t]), t === n ? 5.5 : 3.4, 0, 7); h.fill() } }
  R.passes(l, E, cur).concat(R.sunk(l, E)).filter(o => !o.ok).forEach(o => { h.strokeStyle = SCENE.LAMP[o.i]; h.lineWidth = 2; h.beginPath(); h.arc(tx(o.t), 10, 10, 0, 7); h.stroke() });
  h.fillStyle = '#ffd48a'; h.beginPath(); h.moveTo(px - 5, q - 1); h.lineTo(px + 5, q - 1); h.lineTo(px, q - 8); h.fill(); sc.setAttribute('aria-valuenow', n);
}
function marks(t) {
  const [w, q] = fit(ov, g), l = L(); g.clearRect(0, 0, w, q); g.textAlign = 'center'; g.textBaseline = 'middle'; if (!playing()) return;
  if (guide >= 0 && cur && l.way && l.way[ci]) { // the steps of one solution, for whoever walks now
    const p = R.walk(l, l.way[ci]), on = {}; p.forEach((c, k) => { if (k) (on[c] = on[c] || []).push(k) }); g.strokeStyle = SCENE.LAMP[ci]; g.lineWidth = 2.5; g.setLineDash([2, 7]); g.lineCap = 'round'; g.globalAlpha = .9; g.beginPath(); p.forEach((c, k) => { const s = SCENE.spot(c, .03); k ? g.lineTo(...s) : g.moveTo(...s) }); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.font = "600 14px 'Josefin Sans',Futura,sans-serif";
    for (const k in on) { const a = on[k], parts = []; a.forEach(v => { const z = parts[parts.length - 1]; if (z && z[1] === v - 1) z[1] = v; else parts.push([v, v]) }); const s = parts.map(z => z[0] === z[1] ? z[0] : z[0] + '–' + z[1]).join(' · '), [x, y] = SCENE.spot(k.split(',').map(Number), .03), m = g.measureText(s).width / 2 + 8; g.fillStyle = a.includes(cur.length) ? '#ffd48a' : 'rgba(18,13,46,.82)'; g.beginPath(); g.roundRect(x - m, y - 11, m * 2, 22, 11); g.fill(); g.fillStyle = a.includes(cur.length) ? '#33203a' : '#fff'; g.fillText(s, x, y + 1.5) } }
  R.passes(l, E, cur).filter(o => !o.ok).forEach(o => { const [x, y] = SCENE.spot(o.p, 1.95), r = 14 * (1 + (calm ? 0 : .06 * Math.sin(t * 5))); g.fillStyle = '#fff'; g.strokeStyle = SCENE.LAMP[o.i]; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#2a1c3a'; g.font = "600 16px 'Josefin Sans',Futura,sans-serif"; g.fillText(o.t, x, y + 1.5) });
  // which arrow goes where, until you have found out
  if (!lv && usedKeys < 3 && cur && E.length === 1 && matchMedia('(pointer:fine)').matches) { const p = cur[cur.length - 1]; for (const [d, s] of [[[1, 0], '→'], [[0, 1], '↓']]) { const c = [p[0] + d[0], p[1] + d[1]]; if (tile(l, ...c) === null) continue; const [x, y] = SCENE.spot(c, .03); g.fillStyle = 'rgba(18,13,46,.7)'; g.beginPath(); g.roundRect(x - 13, y - 13, 26, 26, 7); g.fill(); g.fillStyle = '#fff'; g.font = '400 17px sans-serif'; g.fillText(s, x, y + 1) } }
}

/* ---------- the clock ---------- */
let last = 0, heard = -1;
function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - last); last = t; shake = Math.max(0, shake - dt * 4); const T = L().T, now = cur ? cur.length - 1 : T;
  if (perf) run();
  else if (scrub !== null) { vt += (scrub - vt) * (calm ? 1 : Math.min(1, dt * 16)); const n = Math.round(scrub); if (n !== heard) { heard = n; if (n > 0) hear(n, true) } }
  else if (mode === 'rew') { vt -= dt * T / (calm ? .05 : .85); if (vt <= 0) { vt = 0; if (cur) { mode = 'play'; ui() } else mode = 'play' } }
  else if (mode === 'play') { if (cur) { const d = now - vt; vt = calm ? now : Math.abs(d) < .01 ? now : vt + Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(4.4, Math.abs(d) * 7)); if (plan.length && performance.now() - stepAt > MUSIC.stepTime(lv) * 1000) act(plan.shift()) } else { vt += dt * 3; if (vt > T + 3) vt = 0 } }
  else if (mode === 'win' && vt < T + 2) vt = Math.min(T + 2, vt + dt * 7);
  idle(); SCENE.draw({ t, dt, E, vt, cur, shake, late: !!perf, loop: !!perf && perf.loop, mark: playing() }); if (mode !== 'full') score(); marks(t); requestAnimationFrame(frame);
}

/* ---------- input ---------- */
const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
addEventListener('keydown', e => {
  if (open()) { if (e.key === 'Escape') menu(false); return } if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, b = document.activeElement?.tagName === 'BUTTON';
  if (k === 'Escape') return pop(); if (document.activeElement === sc && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); return look(Math.max(0, Math.min(L().T, Math.round(scrub ?? vt) + (k === 'ArrowLeft' ? -1 : 1)))) }
  if (DIR[k]) { e.preventDefault(); if (e.repeat && performance.now() - stepAt < 210) return; plan = []; usedKeys++; act(DIR[k]) }
  else if (k === ' ') { if (b) return; e.preventDefault(); if (!e.repeat) { plan = []; act(null) } } else if (e.repeat) return; else if (k === 'z') undo(); else if (k === 'x') back(); else if (k === 'h') { if (playing()) hint() } else if (k === 'Enter' && !b) { e.preventDefault(); rest() }
});
// Tap a tile to walk there, or swipe along one of the two directions of the floor
let dn = null; cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; audio() }); cv.addEventListener('pointercancel', () => dn = null);
cv.addEventListener('pointerup', e => {
  if (!dn) return; const x = e.clientX - dn[0], y = e.clientY - dn[1], r = Math.hypot(x, y); dn = null; if (popFor) return pop(); if (!playing() || !cur) return;
  if (r < 14) return go(SCENE.pick(e.clientX, e.clientY)); plan = []; const p = cur[cur.length - 1]; let top = null;
  for (const [d, a, b] of [[[1, 0], .866, .5], [[0, 1], -.866, .5], [[-1, 0], -.866, -.5], [[0, -1], .866, -.5]]) { const v = (x * a + y * b) / r + (tile(L(), p[0] + d[0], p[1] + d[1]) !== null ? .3 : 0); if (!top || v > top[1]) top = [d, v] } act(top[0]);
});
// Drag the timeline like the crank of a music box. Let go, and time returns to where you are.
function look(t) { if (!playing() && mode !== 'win') return; plan = []; if (mode === 'rew') mode = 'play'; busy(); scrub = t }
const timeAt = e => Math.max(0, Math.min(L().T, (e.clientX - sc.getBoundingClientRect().left - X0) / colW() - .5));
sc.addEventListener('pointerdown', e => { audio(); pop(); if (perf && mode === 'perf' && !L().free) { perf = null; hush(); mode = 'win'; ui(); cards() } heard = -1; sc.setPointerCapture(e.pointerId); look(timeAt(e)) });
sc.addEventListener('pointermove', e => { if (scrub !== null && sc.hasPointerCapture(e.pointerId)) look(timeAt(e)) });
for (const k of ['pointerup', 'pointercancel']) sc.addEventListener(k, () => { if (mode !== 'win') scrub = null; else { vt = scrub ?? vt; scrub = null } }); sc.addEventListener('blur', () => { if (mode !== 'win') scrub = null });
const tap = (i, f) => $(i).addEventListener('click', () => { audio(); f(); cv.focus({ preventScroll: true }) });
tap('bw', () => { plan = []; act(null) }); tap('bu', undo); tap('be', rest); tap('bb', back); tap('bh', hint); tap('bp', perform); $('bl').onclick = () => menu(true);
tap('bs', () => { snd = !snd; if (live) live.out.gain.value = snd ? 1 : 0; $('bs').textContent = snd ? 'Sound on' : 'Sound off'; $('bs').setAttribute('aria-pressed', snd) });
addEventListener('resize', () => { size = ''; layout() }); document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? mode !== 'full' && mode !== 'perf' && ac.suspend() : ac.resume() });
addEventListener('load', () => MUSIC.load()); document.fonts?.ready.then(() => { size = ''; layout() });

/* ---------- begin ---------- */
restore();
if (!SCENE.init(cv, calm)) { $('say').textContent = 'This game needs WebGL 2, which this browser does not offer.'; $('panel').style.display = 'none' } else {
  const d = window.claude?.hot?.data; load(d?.lv ?? lv, true); if (d?.E && d.cur >= 0) { E = d.E; ci = d.cur; cur = E[ci]; ui() } window.claude?.hot?.snapshot?.(() => ({ lv, E, cur: ci })); requestAnimationFrame(frame);
}
// for the tests in tests/
window.__g = { act, rest, again, load, go, look, symphony, solved, set: b => { best = b; seen = LAST }, st: () => ({ lv, mode, msg, vt, n: E.length, ci, t: cur ? cur.length - 1 : -1, seen, playing: !!perf, loaded: MUSIC.loaded(), ac: ac && ac.state }), song: () => song, selves: () => E, who };
})(window);
