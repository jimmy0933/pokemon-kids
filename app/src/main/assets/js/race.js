// 比賽規則（純邏輯，可在 node 測試）。畫面從 race.events 讀取發生的事。
(function (root) {
  'use strict';
  const BASE = 33, STEER = 15;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Race {
    // o: { track, racers:[{id, special}]（第一個是玩家）, easy, rand }
    constructor(o) {
      this.track = o.track; this.easy = !!o.easy; this.rand = o.rand || Math.random;
      this.laps = o.laps || o.track.def.laps; this.time = 0; this.events = []; this.beans = []; this.done = false; this.finished = 0;
      const row = [2, 0, 1, 3, 4, 5]; // 玩家從第二排出發
      this.karts = o.racers.map((r, i) => ({
        i, id: r.id, special: r.special, player: i === 0, prog: -8 - Math.floor(row[i] / 2) * 7, d: row[i] % 2 ? 3 : -3, v: 0, dv: 0,
        steer: 0, target: 0, think: 0, charge: i ? this.rand() * .4 : .35, stars: 0, place: 0, lap: 0,
        boost: 0, boostMul: 1, shield: 0, giant: 0, fly: 0, magnet: 0, slow: 0, spin: 0, frozen: 0, y: 0, vy: 0,
        skill: this.easy ? .87 + i * .018 : .95 + i * .02, gap: (i - 3) * 9
      }));
      this.player = this.karts[0];
      this.items = o.track.items.map(x => ({ ...x }));
    }
    emit(t, k, x) { this.events.push({ t, k, ...x }); }
    order() { return [...this.karts].sort((a, b) => (a.place || 99) - (b.place || 99) || b.prog - a.prog); }
    rank(k) { return this.order().indexOf(k) + 1; }
    boost(k, t, m) { k.boost = Math.max(k.boost, t); k.boostMul = Math.max(m, k.boost > 0 ? k.boostMul : 1); }
    safe(k) { return k.shield > 0 || k.giant > 0 || k.fly > 0 || k.place > 0; }
    hit(k, kind) {
      if (this.safe(k) || k.spin > 0) { this.emit('block', k); return false; }
      k.spin = .8; k.slow = 1; k.v *= .55; k.boost = 0; this.emit('hit', k, { kind }); return true;
    }

    use(k) {
      if (k.charge < 1 || k.place || k.spin > 0 || k.frozen > 0 || this.time <= 0) return false;
      k.charge = 0;
      const foes = this.karts.filter(o => o !== k && !o.place && !(this.easy && o.player)); // 輕鬆模式不攻擊玩家
      const ahead = foes.filter(o => o.prog > k.prog).sort((a, b) => a.prog - b.prog);
      switch (k.special) {
        case 'dash': this.boost(k, 2.4, 1.6); break;
        case 'shield': k.shield = 6; this.boost(k, 1.4, 1.4); break;
        case 'beans':
          for (const o of [-1, 0, 1]) this.beans.push({ s: k.prog - 5, d: clamp(k.d + o * 2.6, -7, 7), ttl: 12, by: k.i });
          this.boost(k, 1.6, 1.42); break;
        case 'zap':
          ahead.slice(0, 3).forEach(o => { if (!this.safe(o)) { o.slow = 1.5; o.spin = .8; this.emit('zapped', o); } });
          this.boost(k, 1.5, 1.42); break;
        case 'freeze':
          ahead.slice(0, 1).forEach(o => { if (!this.safe(o)) { o.frozen = 1.6; this.emit('frozen', o); } });
          this.boost(k, 1.8, 1.42); break;
        case 'giant': k.giant = 4.5; this.boost(k, 2.2, 1.36); break;
        case 'fly': k.fly = 3; this.boost(k, 3, 1.42); break;
        case 'stomp': // 跳起來用力踩，附近的車會被震到
          k.vy = 9; k.y = .01; foes.filter(o => Math.abs(o.prog - k.prog) < 20).forEach(o => this.hit(o, 'stomp'));
          this.boost(k, 2, 1.5); break;
        case 'magnet': k.magnet = 6; this.boost(k, 1.8, 1.42); break;
      }
      this.emit('special', k); return true;
    }

    ai(k, dt) {
      const T = this.track; k.think -= dt;
      if (k.think <= 0) { k.think = 1 + this.rand() * 2; k.target = (this.rand() * 2 - 1) * 5.5; }
      for (const f of T.forks) {
        const to = T.delta(f.a, k.prog);
        if (to < 30 && to > -(f.b - f.a) && Math.abs(k.target) < 3.6) k.target = (k.target < 0 ? -1 : 1) * 5;
      }
      for (const it of this.items) if (it.type === 'cone' && !it.off) {
        const to = T.delta(it.s, k.prog);
        if (to > 0 && to < 22 && Math.abs(it.d - k.target) < 2.4) k.target = it.d + (it.d > 0 ? -3.4 : 3.4);
      }
      k.steer = clamp((k.target - k.d) * .5, -1, 1);
      if (k.charge >= 1 && this.rand() < dt * .4) this.use(k);
    }

    step(dt) {
      this.time += dt; const T = this.track, P = this.player;
      for (const k of this.karts) {
        for (const f of ['boost', 'shield', 'giant', 'fly', 'magnet', 'slow', 'spin', 'frozen']) k[f] = Math.max(0, k[f] - dt);
        if (!k.boost) k.boostMul = 1;
        k.charge = Math.min(1, k.charge + dt / (k.player ? 13 : 20));
        if (!k.player || k.place) this.ai(k, dt);
        const c = T.at(k.prog);
        let want = BASE * k.boostMul;
        if (!k.player) {
          want *= k.skill;
          if (!k.place && !P.place) want *= 1 + clamp((P.prog + k.gap - k.prog) / 160, this.easy ? -.2 : -.1, this.easy ? .06 : .1);
        }
        if (k.slow > 0) want *= .62;
        if (k.frozen > 0) want = 6;
        if (k.place) want = BASE * .75;
        const edge = T.HALF - .9, off = Math.abs(k.d) > edge;
        if (off && !k.fly) want *= .84;
        want *= 1 - clamp(c.slope, -.2, .2) * .4;
        k.v += (want - k.v) * Math.min(1, dt * (want > k.v ? 1.9 : 3));

        // 轉彎：彎道會把車往外甩，輕鬆模式幾乎抵銷並自動回到路中間
        const assist = this.easy && k.player && !k.steer;
        let dv = k.steer * STEER - c.k * k.v * (k.player ? (this.easy ? 1.2 : 6) : 1.5);
        if (assist) dv -= clamp(k.d - clamp(k.d, -3.5, 3.5), -3, 3) * 1.6;
        if (Math.abs(k.d) > edge) dv -= Math.sign(k.d) * (Math.abs(k.d) - edge) * 14;
        k.dv += (dv - k.dv) * Math.min(1, dt * 9);
        const before = k.prog, dBefore = k.d;
        k.d = clamp(k.d + k.dv * dt, -T.HALF - .8, T.HALF + .8);
        k.prog += k.v * dt / Math.max(.6, 1 - c.k * k.d); // 走內側比較短

        const goal = k.fly > .35 ? 3.4 : 0;
        if (k.fly > 0 || k.y > 0) { k.vy += ((goal - k.y) * 22 - k.vy * 6) * dt; k.y = Math.max(0, k.y + k.vy * dt); if (!k.y) k.vy = 0; }

        for (const f of T.forks) { // 分隔島
          const x = T.delta(k.prog, f.a);
          if (x > -4 && x < f.b - f.a && Math.abs(k.d) < 2.7 && !k.fly) {
            k.d += ((k.d || k.dv || 1) < 0 ? -1 : 1) * Math.min(2.7 - Math.abs(k.d), dt * 22);
          }
        }
        for (const it of this.items) {
          if (it.off > this.time) continue;
          const x = T.delta(it.s, k.prog), reach = k.magnet && it.type === 'star' ? 14 : 0;
          if (Math.abs(x) > 2 + reach) continue;
          const near = Math.abs(it.d - k.d);
          if (it.type === 'star' && k.player && near < 2.1 + reach && (k.y < 2 || reach)) {
            it.off = this.time + 12; k.stars++; k.charge = Math.min(1, k.charge + .06); this.emit('star', k, { item: it });
          } else if (it.type === 'pad' && near < 2.4 && k.y < 1.5 && k.boost < .9) {
            this.boost(k, 1.2, 1.45); this.emit('pad', k);
          } else if (it.type === 'cone' && near < 1.7 && k.y < 1.5) {
            it.off = this.time + 8; this.emit('cone', k, { item: it }); this.hit(k, 'cone');
          }
        }
        for (const b of this.beans) if (b.by !== k.i && !(this.easy && k.player) && k.y < 1.5 && Math.abs(T.delta(b.s, k.prog)) < 1.6 && Math.abs(b.d - k.d) < 1.7) {
          b.ttl = 0; this.hit(k, 'bean');
        }
        const lap = Math.floor(k.prog / T.L);
        if (lap > k.lap) {
          k.lap = lap;
          if (lap >= this.laps && !k.place) { k.place = ++this.finished; k.finishTime = this.time; this.emit('finish', k); if (k.player) this.done = true; }
          else if (!k.place) this.emit('lap', k, { lap });
        }
        k.lean = (k.d - dBefore) / dt; k.moved = k.prog - before;
      }
      this.beans = this.beans.filter(b => (b.ttl -= dt) > 0);

      for (let i = 0; i < this.karts.length; i++) for (let j = i + 1; j < this.karts.length; j++) { // 車碰車只會彈開
        const a = this.karts[i], b = this.karts[j], ds = T.delta(a.prog, b.prog), dd = a.d - b.d;
        const w = 2.3 + (a.giant ? .8 : 0) + (b.giant ? .8 : 0);
        if (Math.abs(ds) > 3.2 || Math.abs(dd) > w || Math.abs(a.y - b.y) > 1.6) continue;
        const push = (w - Math.abs(dd)) * .5 * Math.min(1, dt * 14), sg = dd >= 0 ? 1 : -1;
        if (!a.giant) a.d += sg * push * (b.giant ? 2 : 1);
        if (!b.giant) b.d -= sg * push * (a.giant ? 2 : 1);
        if (a.giant && !b.giant && !b.spin && !(this.easy && b.player)) this.hit(b, 'giant');
        if (b.giant && !a.giant && !a.spin && !(this.easy && a.player)) this.hit(a, 'giant');
        if ((a.player || b.player) && this.time - (this.lastBump || -9) > .5) { this.lastBump = this.time; this.emit('bump', a.player ? a : b); }
      }
    }
  }
  const api = { Race, BASE };
  if (typeof module !== 'undefined') module.exports = api; else root.RACE = api;
})(typeof window !== 'undefined' ? window : globalThis);
