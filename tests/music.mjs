// Checks the written notes without a browser:  node tests/music.mjs
import fs from 'fs'; import vm from 'vm';
for (const f of ['levels.js', 'rules.js', 'music.js']) vm.runInThisContext(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), f);
const { LEVELS, RULES: r, MUSIC: m, PARTS } = globalThis, bad = [], check = (ok, what) => { if (!ok) bad.push(what) };
const pad = (L, E) => E.map(p => Array.from({ length: L.T + 1 }, (_, t) => r.at(p, t)));
const who = (i, l) => PARTS[l][i], list = LEVELS.map((L, l) => ({ l, E: L.free ? [] : pad(L, L.way.map(s => r.walk(L, s))) })).filter(o => o.E.length);
const range = { harp: [43, 95], glock: [74, 105], marimba: [45, 91], violin: [53, 90], cello: [34, 73], bass: [32, 46], bells: [76, 92] };
const sig = s => s.ev.map(e => [e.b.toFixed(2), e.k, e.n].join()).sort().join(' ');

for (const { l, E } of list) {
  const name = `level ${l + 1}`, song = m.compose([{ l, E }], false, who), moves = E.reduce((n, p) => n + p.filter((q, t) => t && !r.same(q, p[t - 1])).length, 0);
  // every step is a note: each move is heard once each time through, on that self's own instrument
  const own = song.ev.filter(e => e.i !== undefined && e.tile && !e.wait && e.k === who(e.i, l) && Number.isInteger(e.b));
  check(own.length >= moves * 2, `${name}: ${moves * 2} steps but ${own.length} notes`);
  let rub = 0, steps = {}; own.forEach(e => (steps[e.b] = steps[e.b] || []).push(e.n));
  Object.values(steps).forEach(a => a.forEach((v, i) => a.slice(i + 1).forEach(w => { if ([1, 2, 13].includes(Math.abs(v - w))) rub++ })));
  check(rub === 0, `${name}: ${rub} close clashes between selves`);
  song.ev.forEach(e => check(range[e.k] && e.n >= range[e.k][0] && e.n <= range[e.k][1] && e.g > 0 && e.g < 1.1, `${name}: ${e.k} plays ${e.n} at ${e.g.toFixed(2)}`));
  // what you hear while walking is what is played back
  for (let n = 1; n < Math.max(...E.map(p => p.length)); n++) {
    const live = m.stepNotes(l, E, i => who(i, l), n).filter(e => !e.wait && e.k === who(e.i, l) && e.d === 0).map(e => e.i + ':' + e.n).sort().join();
    const back = own.filter(e => e.b === n - 1).map(e => e.i + ':' + e.n).sort().join(); check(live === back, `${name}: step ${n} sounds ${live} but plays back ${back}`);
  }
}
// another way through is another tune
const L = LEVELS[1], other = pad(L, [r.walk(L, 'UURRRRR'), r.walk(L, '..RRRRRRR')]);
check(r.won(L, other), 'the other way through level 2 should work'); check(sig(m.compose([{ l: 1, E: other }], false, who)) !== sig(m.compose([list[1]], false, who)), 'two solutions give the same tune');
const all = m.compose(list, true, who); let gap = 0; all.ev.forEach((e, i) => { if (i) gap = Math.max(gap, e.t - all.ev[i - 1].t) });
check(gap < 2.2, `silence of ${gap.toFixed(1)} s inside the symphony`);
console.log(bad.length ? [...new Set(bad)].join('\n') : `notes fine; symphony ${Math.floor(all.dur / 60)}:${String(Math.round(all.dur % 60)).padStart(2, '0')}, ${all.ev.length} notes, longest pause ${gap.toFixed(1)} s`);
process.exit(bad.length ? 1 : 0);
