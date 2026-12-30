// Checks every level without a browser:  node tests/rules.mjs
// Contains no solutions of its own, but plays the ones the hints show.
import fs from 'fs'; import vm from 'vm';
for (const f of ['levels.js', 'rules.js']) vm.runInThisContext(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), f);
const { LEVELS, RULES: r } = globalThis; const bad = [];
const check = (ok, what) => { if (!ok) bad.push(what) };
LEVELS.forEach((L, i) => {
  const H = r.heights(L), name = `level ${i + 1}`;
  L.m.forEach((q, y) => [...q].forEach((c, x) => {
    if (c === ' ') return; const h = H[[x, y]]; check(h !== undefined, `${name}: ${x},${y} has no height`);
    // nothing may rise toward the viewer, or it would hide the path behind it
    for (const d of [[1, 0], [0, 1]]) { const k = H[[x + d[0], y + d[1]]]; check(k === undefined || k <= h, `${name}: ${x},${y} is hidden`) }
  }));
  check((2 * L.T) % L.ch.split(' ').length === 0, `${name}: chords do not fit its length`);
  if (L.free) return;
  const E = L.way.map(s => r.walk(L, s));
  E.forEach((p, k) => {
    check(p.length - 1 <= L.T, `${name}: self ${k + 1} walks too far`);
    for (let t = 1; t < p.length; t++) check(r.same(p[t], p[t - 1]) || !r.ground(L, p[t - 1], p[t]), `${name}: self ${k + 1} cannot make step ${t}`);
  });
  check(E.length <= L.K && r.won(L, E), `${name}: the shown way does not solve it`);
  check(!r.won(L, E.slice(0, -1)), `${name}: solved with one self too few`);
});
// Walking an old self again: help still only comes from those who came before in levels 1 to 4.
const A = LEVELS[0], one = r.walk(A, 'DD'), two = r.walk(A, 'RRRRR');
check(!r.won(A, [two, one]), 'level 1: a later self must not hold the gate for an earlier one');
const S = LEVELS[2], [x, y, z] = S.way.map(s => r.walk(S, s));
check(!r.won(S, [r.walk(S, 'D'), y, z]) && r.sunk(S, [r.walk(S, 'D'), y, z]).length > 0, 'level 3: a crossing needs the one who stood there');
check(!r.won(S, [z, x, y]), 'level 3: the first one in cannot climb out');
console.log(bad.length ? bad.join('\n') : `${LEVELS.length - 1} levels solved, rules hold`); process.exit(bad.length ? 1 : 0);
