// The rules, as plain functions. E is the list of selves, each a list of [x, y] positions, one per step.
// A slot in E can be empty while an old self is being walked again.
(function (G) {
const same = (p, q) => !!p && !!q && p[0] === q[0] && p[1] === q[1];
const at = (p, t) => p[Math.max(0, Math.min(t, p.length - 1))];
const tile = (L, x, y) => { const r = L.m[y], c = r && r[x]; return c === undefined || c === ' ' ? null : c };
const start = L => { for (let y = 0; y < L.m.length; y++) { const x = L.m[y].indexOf('S'); if (x >= 0) return [x, y] } };
const isGate = c => !!c && 'ABCDE'.includes(c);
const FALL = { '>': [1, 0], '<': [-1, 0], 'v': [0, 1], '^': [0, -1] };

// Is a plate held at step t? It stays down one step after you leave, so you can follow right behind.
// o.cur is the self still walking: unless o.pad is set, nobody counts on where it will be later.
// o.lim: only selves before this one count. In the first four levels, help comes from those who came before.
function held(L, E, l, t, o = {}) {
  return E.some((p, i) => p && i < (o.lim ?? 99) && [t, t - 1].some(k => {
    if (k < 0 || (p === o.cur && !o.pad && k > p.length - 1)) return false;
    return tile(L, ...at(p, k)) === l;
  }));
}
const bells = L => { const o = []; L.m.forEach((r, y) => [...r].forEach((c, x) => c === '*' && o.push([x, y]))); return o };
const struck = (L, E, t) => { const b = bells(L); return !!b.length && t > 0 && b.every(z => E.some(p => p && t < p.length && same(p[t], z) && !same(p[t - 1], z))) };
function opened(L, E, g, t, o) {
  if (g === 'E') { for (let k = 1; k <= t; k++) if (struck(L, E, k)) return true; return false }
  return g === 'D' ? held(L, E, 'a', t, o) && held(L, E, 'b', t, o) : held(L, E, g.toLowerCase(), t, o);
}

// Every time someone walks through a gate, and whether it was held for them.
function passes(L, E, cur, pad) {
  const out = [];
  E.forEach((p, i) => {
    if (p) for (let t = 1; t < p.length; t++) {
      const g = tile(L, ...p[t]);
      if (isGate(g) && !same(p[t], p[t - 1])) out.push({ i, t, g, p: p[t], ok: opened(L, E, g, t, { cur, pad, lim: L.all ? 99 : i }) });
    }
  });
  return out;
}

// Can self i, standing in the stream at step n, climb out? Only over someone who waded in before.
function afloat(L, E, i, n) {
  const p = E[i], w = p[n]; if (tile(L, ...w) !== '~') return true;
  let e = n; while (e > 0 && same(p[e - 1], w)) e--;
  return E.some((q, j) => q && j < i && (same(at(q, e), w) || same(at(q, e - 1), w)));
}
// Crossings that stopped being possible because an earlier self was walked again.
function sunk(L, E) {
  const out = [];
  E.forEach((p, i) => { if (p) for (let t = 1; t < p.length; t++) if (!same(p[t], p[t - 1]) && !afloat(L, E, i, t - 1)) out.push({ i, t, p: p[t - 1] }) });
  return out;
}

const home = (L, p) => tile(L, ...p[p.length - 1]) === 'G';
function won(L, E, cur) {
  if (L.free || E.some(p => !p)) return false;
  if (cur && !home(L, cur)) return false;
  if (L.all ? !(E.length > 1 && E.every(p => home(L, p))) : !E.some(p => home(L, p))) return false;
  return passes(L, E, cur, true).every(o => o.ok) && !sunk(L, E).length;
}

// May a self at p step to q by the lie of the land alone? Returns a reason when it may not.
function ground(L, p, q) {
  const c = tile(L, ...q), d = [q[0] - p[0], q[1] - p[1]]; if (c === null) return 'edge';
  const f = FALL[c]; if (f && f[0] === -d[0] && f[1] === -d[1]) return 'climb';
  const h = FALL[tile(L, ...p)]; if (h && !same(h, d)) return 'ledge';
  return '';
}
const golden = (L, E, t) => E.some(p => p && p.some((q, k) => k <= t && tile(L, ...q) === 'n'));
const MOVES = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], '.': [0, 0] };
const walk = (L, s) => { const p = [start(L)]; for (const c of s) { const o = p[p.length - 1], d = MOVES[c]; p.push([o[0] + d[0], o[1] + d[1]]) } return p };

// Height of every tile, following stairs and ledges down from the start.
function heights(L) {
  const H = {}, s = start(L), st = L.st || {}, q = [s]; H[s] = 0;
  const drop = (p, d) => { const f = FALL[st[p]] || FALL[tile(L, ...p)]; return f && same(f, d) ? 1 : 0 };
  while (q.length) {
    const p = q.shift();
    for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [p[0] + d[0], p[1] + d[1]], c = tile(L, ...n); if (c === null || H[n] !== undefined) continue;
      if (FALL[c] && same(FALL[c], [-d[0], -d[1]])) continue;          // reached from its own side instead
      H[n] = H[p] - drop(p, d) + drop(n, [-d[0], -d[1]]); q.push(n);
    }
  }
  const lo = Math.min(...Object.values(H)); for (const k in H) H[k] -= lo;
  return H;
}
G.RULES = { same, at, tile, start, isGate, FALL, held, struck, opened, passes, afloat, sunk, home, won, ground, golden, walk, heights, bells };
})(typeof window === 'undefined' ? globalThis : window);
