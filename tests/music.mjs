// Checks the written notes without a browser:  node tests/music.mjs [-v]
import fs from 'fs'; import vm from 'vm';
for (const f of ['levels.js', 'rules.js', 'music.js']) vm.runInThisContext(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), f);
const { LEVELS, RULES: r, MUSIC: m, PARTS } = globalThis, bad = [], check = (ok, what) => { if (!ok) bad.push(what) }, talk = process.argv.includes('-v');
const pad = (L, E) => E.map(p => Array.from({ length: L.T + 1 }, (_, t) => r.at(p, t)));
const who = (i, l) => PARTS[l][i], list = LEVELS.map((L, l) => ({ l, E: L.free ? [] : pad(L, L.way.map(s => r.walk(L, s))) })).filter(o => o.E.length);
const range = { harp: [41, 95], glock: [74, 105], marimba: [45, 91], violin: [53, 90], cello: [34, 73], bass: [32, 52], chime: [62, 99], strings: [36, 84] };
const sig = s => s.ev.map(e => [e.b.toFixed(2), e.k, e.n].join()).sort().join(' '), NAME = 'C C# D Eb E F F# G Ab A Bb B'.split(' '), nm = n => NAME[n % 12] + (Math.floor(n / 12) - 1);

// How long a note is really heard, in steps
const lasts = { harp: 2, glock: 1, marimba: 1, violin: 1, cello: 1, bass: 2, chime: 2 };
// Two notes a semitone apart (or a minor ninth) that are struck together, or struck against a held one
function rubs(ev, from, to) {
  const out = [], on = ev.filter(e => e.b >= from && e.b < to && e.g > .05).map(e => ({ ...e, end: e.b + (e.hold || lasts[e.k]) }));
  on.forEach((a, i) => on.slice(i + 1).forEach(z => { const [p, q] = a.b <= z.b ? [a, z] : [z, a], d = Math.abs(p.n - q.n); if ((q.b - p.b < .4 || (p.hold && q.b < p.end - .4)) && (d === 1 || d === 13) && Number.isInteger(q.b)) out.push({ b: q.b, a: p.k + ' ' + nm(p.n), z: q.k + ' ' + nm(q.n), g: Math.min(p.g, q.g) }) }));
  return out;
}

LEVELS.forEach((L, l) => { // the tune fits its passage, and leans on the harmony
  const t = m.tune(L.tune), cs = m.chordsOf(l), bar = m.barOf(l); check(t.len === L.T, `level ${l + 1}: the tune lasts ${t.len} steps, not ${L.T}`); check(Number.isInteger(bar) && (bar === 3 || bar === 4), `level ${l + 1}: bars of ${bar}`);
  t.notes.filter(n => n.d >= 1).forEach(n => { const c = cs[(L.T + n.b) / bar | 0]; check(c.col.includes(n.n % 12) || c.arp.includes(n.n % 12), `level ${l + 1}: the tune rests on ${nm(n.n)} over ${c.name}`) });
});
let all = 0, count = 0;
for (const { l, E } of list) {
  const name = `level ${l + 1}`, song = m.compose([{ l, E }], false, who), moves = E.reduce((n, p) => n + p.filter((q, t) => t && !r.same(q, p[t - 1])).length, 0);
  // every step is a note: each move is heard once each time through, on that self's own instrument
  const own = song.ev.filter(e => e.i !== undefined && e.tile && !e.wait && !e.bell && e.k === who(e.i, l) && Number.isInteger(e.b));
  check(own.length >= moves * 2, `${name}: ${moves * 2} steps but ${own.length} notes`);
  let rub = 0, steps = {}; own.forEach(e => (steps[e.b] = steps[e.b] || []).push(e.n));
  Object.values(steps).forEach(a => a.forEach((v, i) => a.slice(i + 1).forEach(w => { if ([1, 2, 13].includes(Math.abs(v - w))) rub++ })));
  check(rub === 0, `${name}: ${rub} close clashes between selves`);
  const hard = rubs(song.ev, 0, 2 * LEVELS[l].T); all += hard.length; count += song.ev.length; if (talk) console.log(name, hard.length, 'of', song.ev.length, hard.slice(0, 6).map(h => `${h.b}: ${h.a} / ${h.z}`).join(' | '));
  song.ev.forEach(e => check(range[e.k] && e.n >= range[e.k][0] && e.n <= range[e.k][1] && e.g > 0 && e.g < 1.1, `${name}: ${e.k} plays ${nm(e.n)} at ${e.g.toFixed(2)}`));
  // what you hear while walking is what is played back
  for (let n = 1; n < Math.max(...E.map(p => p.length)); n++) {
    const live = m.stepNotes(l, E, i => who(i, l), n).filter(e => e.i !== undefined && !e.wait && !e.bell && e.k === who(e.i, l) && e.d === 0).map(e => e.i + ':' + e.n).sort().join();
    const back = own.filter(e => e.b === n - 1).map(e => e.i + ':' + e.n).sort().join(); check(live === back, `${name}: step ${n} sounds ${live} but plays back ${back}`);
  }
  if (talk) E.forEach((p, i) => console.log('   ', who(i, l).padEnd(8), own.filter(e => e.i === i && e.b < 2 * LEVELS[l].T).map(e => (e.b === LEVELS[l].T ? '‖ ' : '') + nm(e.n)).join(' ')));
}
check(all < count * .012, `${all} rough semitones in ${count} notes`);
// another way through is another tune
const L = LEVELS[1], other = pad(L, [r.walk(L, 'UURRRRR'), r.walk(L, '..RRRRRRR')]);
check(r.won(L, other), 'the other way through level 2 should work'); check(sig(m.compose([{ l: 1, E: other }], false, who)) !== sig(m.compose([list[1]], false, who)), 'two solutions give the same tune');
const whole = m.compose(list, true, who); let gap = 0; whole.ev.forEach((e, i) => { if (i) gap = Math.max(gap, e.t - whole.ev[i - 1].t) });
whole.ev.forEach(e => check(e.n >= range[e.k][0] && e.n <= range[e.k][1], `whole piece: ${e.k} plays ${nm(e.n)}`)); const rough = rubs(whole.ev, 0, 1e9); check(rough.length < whole.ev.length * .012, `whole piece: ${rough.length} rough semitones`);
if (talk) { console.log('whole', rough.length, 'of', whole.ev.length); const from = whole.segs[whole.segs.length - 1].b; console.log('ending', rubs(whole.ev, from, 1e9).map(h => `${h.b - from}: ${h.a} / ${h.z}`).join(' | ')) }
for (let n = 1; n <= 12; n++) for (const one of [list.slice(0, n), [list[n - 1]], list.filter((_, i) => i % n === 0)]) m.compose(one, true, who).ev.forEach(e => check(e.n >= range[e.k][0] && e.n <= range[e.k][1] && e.t >= 0, `${one.map(o => o.l + 1)} as one piece: ${e.k} plays ${nm(e.n)}`));
check(gap < 2.2, `silence of ${gap.toFixed(1)} s inside the symphony`);
console.log(bad.length ? [...new Set(bad)].slice(0, 40).join('\n') : `notes fine; symphony ${Math.floor(whole.dur / 60)}:${String(Math.round(whole.dur % 60)).padStart(2, '0')}, ${whole.ev.length} notes, ${rough.length} rough semitones, longest pause ${gap.toFixed(1)} s`);
process.exit(bad.length ? 1 : 0);
