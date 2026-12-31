// 賽道幾何（純數學，不依賴畫面）。位置用 s（沿賽道距離）與 d（離中線，右為正）表示。
(function (root) {
  'use strict';
  const HALF = 8; // 路面半寬

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

  function build(def) {
    const n = def.h.length, pts = [];
    for (let i = 0; i < n; i++) {
      if (def.pts) { pts.push([def.pts[i][0], def.h[i], def.pts[i][1]]); continue; } // 直接給控制點
      const a = i / n * Math.PI * 2;
      pts.push([Math.sin(a) * def.r[i], def.h[i], -Math.cos(a) * def.r[i]]);
    }
    let dense = [];
    for (let i = 0; i < n; i++) {
      const p = [-1, 0, 1, 2].map(o => pts[(i + o + n) % n]);
      for (let j = 0; j < 100; j++) dense.push([0, 1, 2].map(k => cr(p[0][k], p[1][k], p[2][k], p[3][k], j / 100)));
    }
    // 縮放到指定長度，再依弧長重新取樣
    const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
    let len = 0;
    dense.forEach((p, i) => { len += flat(p, dense[(i + 1) % dense.length]); });
    const sc = def.length / len;
    dense = dense.map(p => [p[0] * sc, p[1], p[2] * sc]);
    const L = def.length, N = Math.round(L / 2), ds = L / N, S = [];
    let acc = 0, idx = 0;
    for (let i = 0; i < N; i++) {
      const want = i * ds;
      for (;;) {
        const a = dense[idx % dense.length], b = dense[(idx + 1) % dense.length], l = flat(a, b);
        if (acc + l >= want || idx > dense.length * 2) {
          const t = (want - acc) / l;
          S.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t });
          break;
        }
        acc += l; idx++;
      }
    }
    const at = i => S[(i + N) % N];
    const ys = S.map((_, i) => { let y = 0; for (let o = -6; o <= 6; o++) y += at(i + o).y; return y / 13; });
    S.forEach((p, i) => { p.y = ys[i]; });
    S.forEach((p, i) => {
      const a = at(i - 1), b = at(i + 1), l = Math.hypot(b.x - a.x, b.z - a.z);
      p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.slope = (b.y - a.y) / l;
    });
    const raw = S.map((p, i) => { // 右轉為正
      const a = at(i - 1), b = at(i + 1);
      return Math.asin(Math.max(-1, Math.min(1, a.tx * b.tz - a.tz * b.tx))) / (2 * ds);
    });
    S.forEach((p, i) => { let k = 0; for (let o = -4; o <= 4; o++) k += raw[(i + o + N) % N]; p.k = k / 9; });

    const T = { def, S, N, ds, L, HALF, forks: [], items: [] };
    T.wrap = s => ((s % L) + L) % L;
    T.at = s => {
      const f = T.wrap(s) / ds, i = Math.floor(f) % N, t = f - Math.floor(f), a = S[i], b = S[(i + 1) % N], o = {};
      for (const key of ['x', 'y', 'z', 'tx', 'tz', 'k', 'slope']) o[key] = a[key] + (b[key] - a[key]) * t;
      return o;
    };
    T.pos = (s, d) => { const p = T.at(s); return { x: p.x - p.tz * d, y: p.y, z: p.z + p.tx * d, tx: p.tx, tz: p.tz, k: p.k, slope: p.slope }; };
    T.delta = (a, b) => { let v = T.wrap(a - b); return v > L / 2 ? v - L : v; };

    // 岔路放在彎道：內側比較短，就是捷徑
    const FL = 56, cand = [];
    for (let s = L * .14; s < L * .84; s += 6) {
      let k = 0; for (let x = 0; x <= FL; x += 4) k += T.at(s + x).k;
      cand.push({ s, k: k / 15 });
    }
    cand.sort((a, b) => Math.abs(b.k) - Math.abs(a.k));
    for (const c of cand) {
      if (T.forks.length >= def.forks) break;
      if (T.forks.every(f => Math.abs(T.delta(f.a, c.s)) > 190)) T.forks.push({ a: c.s, b: c.s + FL, inner: Math.sign(c.k) || 1 });
    }
    const R = rng(def.seed), inFork = (s, m) => T.forks.some(f => s > f.a - m && s < f.b + m);
    const add = (type, s, d) => T.items.push({ type, s: T.wrap(s), d, id: T.items.length, off: 0 });
    for (const f of T.forks) {
      add('pad', f.a + 14, f.inner * 5); add('pad', f.a + 40, f.inner * 5);
      for (let i = 0; i < 6; i++) add('star', f.a + 8 + i * 8, -f.inner * 5);
    }
    // 星星連成弧線
    let lane = 0;
    for (let s = 46; s < L - 30; s += 62) {
      if (inFork(s + 12, 34)) continue;
      const from = lane; lane = (R() * 2 - 1) * 5.2;
      for (let i = 0; i < 5; i++) add('star', s + i * 6, from + (lane - from) * i / 4);
    }
    for (let i = 0; i < 4; i++) { const s = L * (.1 + i * .24); if (!inFork(s, 25)) add('pad', s, (R() * 2 - 1) * 4.5); }
    for (let i = 0; i < def.cones; i++) {
      const s = 90 + (L - 150) * (i + .3 + R() * .4) / def.cones, d = (R() < .5 ? -1 : 1) * (1.5 + R() * 4.5);
      if (!inFork(s, 26) && !T.items.some(o => o.type === 'pad' && Math.abs(T.delta(o.s, s)) < 14)) add('cone', s, d);
    }
    return T;
  }
  const api = { build, rng, HALF };
  if (typeof module !== 'undefined') module.exports = api; else root.TRACK = api;
})(typeof window !== 'undefined' ? window : globalThis);
