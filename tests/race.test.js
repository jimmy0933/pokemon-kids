const test = require('node:test'), assert = require('node:assert');
const J = '../app/src/main/assets/js/';
const D = require(J + 'data.js'), TR = require(J + 'track.js'), { Race } = require(J + 'race.js');

function run(def, easy, seed, bot, first = 0) {
  const track = TR.build(def), rand = TR.rng(seed);
  const ms = [...D.MONSTERS.slice(first), ...D.MONSTERS.slice(0, first)].slice(0, 6);
  const race = new Race({ track, easy, rand, racers: ms });
  while (!race.done && race.time < 300) {
    if (bot) bot(race);
    race.step(1 / 60);
    for (const k of race.karts) assert.ok(Number.isFinite(k.prog + k.d + k.v + k.y) && Math.abs(k.d) <= 9.5, '車輛離開賽道');
  }
  return race;
}
// 會看彎道、閃障礙、隨時放絕招的玩家
const good = r => {
  const p = r.player, T = r.track; let t = 0;
  for (const f of T.forks) { const x = T.delta(f.a, p.prog); if (x < 35 && x > -56) t = f.inner * 5; }
  if (!t) for (const it of r.items) { const x = T.delta(it.s, p.prog); if (it.type === 'pad' && x > 0 && x < 45) t = it.d; }
  for (const it of r.items) { const x = T.delta(it.s, p.prog); if (it.type === 'cone' && x > 0 && x < 25 && Math.abs(it.d - t) < 2.5) t = it.d + (it.d > 0 ? -3.5 : 3.5); }
  p.steer = p.d < t - .5 ? 1 : p.d > t + .5 ? -1 : 0; r.use(p);
};

test('賽道彎度平順、不交叉、有捷徑', () => {
  for (const def of D.TRACKS) {
    const T = TR.build(def), r = 1 / Math.max(...T.S.map(p => Math.abs(p.k)));
    assert.ok(r > 19, `${def.name} 最小半徑 ${r}`);
    assert.equal(T.forks.length, def.forks);
    for (let i = 0; i < T.N; i += 3) for (let j = i + 25; j < T.N; j += 3) {
      if (T.N - j + i < 25) continue;
      assert.ok(Math.hypot(T.S[i].x - T.S[j].x, T.S[i].z - T.S[j].z) > 34, def.name + ' 路段太近');
    }
  }
});
test('完全不碰螢幕也能跑完', () => {
  for (const def of D.TRACKS) for (const easy of [true, false]) {
    const r = run(def, easy, 3); assert.ok(r.done, def.name);
    console.log(def.name, easy ? '輕鬆' : '普通', '不操作', r.player.place, r.time.toFixed(0) + 's');
  }
});
test('每隻怪獸認真玩，兩種難度都有機會贏', () => {
  for (const easy of [true, false]) {
    let win = 0, sum = 0, n = 0, time = 0;
    for (const def of D.TRACKS) for (let m = 0; m < D.MONSTERS.length; m++) { const r = run(def, easy, 10 + m, good, m); assert.ok(r.done); win += r.player.place === 1; sum += r.player.place; time += r.time; n++; }
    console.log(easy ? '輕鬆' : '普通', '勝率', win / n, '平均名次', sum / n, '平均秒數', time / n);
    assert.ok(win / n > (easy ? .6 : .3)); assert.ok(time / n > 65 && time / n < 110);
  }
});
test('輕鬆模式電腦不會攻擊玩家', () => {
  const r = run(D.TRACKS[0], true, 5); assert.ok(!r.events.some(e => e.k === r.player && ['zapped', 'frozen'].includes(e.t)));
});
