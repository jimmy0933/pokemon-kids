(function () {
  'use strict';
  const T = THREE, { MONSTERS, CARS: RIDES, TRACKS, PAINTS, WHEELS, PRIZE } = DATA, $ = id => document.getElementById(id);
  const TYPE = Object.fromEntries(MONSTERS.map(m => [m.type, m.color])), KEY = 'monster-racer-v1';
  const save = Object.assign({ stars: 0, mons: ['dino', 'ember', 'bubble'], mon: 'dino', rides: ['classic', 'egg'], ride: 'egg', tracks: ['meadow'], track: 'meadow', paints: ['own'], paint: 'own', wheels: ['plain', 'dino'], wheel: 'dino', easy: true, mute: false, best: {}, runs: {} }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  // 舊存檔補上新的免費項目
  for (const [key, list] of [['mons', MONSTERS], ['rides', RIDES], ['wheels', WHEELS]]) for (const x of list) if (!x.price && !save[key].includes(x.id)) save[key].push(x.id);
  // 新賽道插在中間：已開放的賽道之前全部開放；跑完過的下一條也開放
  { const top = Math.max(...save.tracks.map(id => TRACKS.findIndex(t => t.id === id)), ...Object.keys(save.best).map(id => TRACKS.findIndex(t => t.id === id) + 1)); save.tracks = TRACKS.slice(0, Math.min(TRACKS.length, top + 1)).map(t => t.id); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 無法存檔時仍可玩 */ } };
  const by = (a, id) => a.find(x => x.id === id) || a[0];

  // ---- 畫面 ----
  const renderer = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping;
  const post = POST.create(renderer), AT = [0, 3, 8], levelOf = id => AT.filter(n => (save.runs[id] || 0) >= n).length; // 跑 3 場、8 場各長大一次
  const cam = new T.PerspectiveCamera(70, 1, .3, 900); let ratio = Math.min(devicePixelRatio || 1, 2), H = 800;
  function resize() { const w = innerWidth, h = innerHeight; H = h * ratio; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); post.resize(Math.round(w * ratio), Math.round(h * ratio)); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize);

  // 粒子
  const NP = 420, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), ps = new Float32Array(NP), parts = [...Array(NP)].map(() => ({ life: 0 })); let pi = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('c', new T.BufferAttribute(pc, 4)); pg.setAttribute('s', new T.BufferAttribute(ps, 1));
  const pm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 800 } }, vertexShader: 'attribute vec4 c; attribute float s; uniform float px; varying vec4 v; void main(){ v = c; vec4 q = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*q; gl_PointSize = s*px/max(.5,-q.z); }', fragmentShader: 'varying vec4 v; void main(){ float d = length(gl_PointCoord-.5); if (d > .5) discard; float k = 1.-d*2.; gl_FragColor = vec4(v.rgb + k*k*.4, v.a*smoothstep(0.,.75,k));\n#include <colorspace_fragment>\n}' });
  const points = new T.Points(pg, pm); points.frustumCulled = false; points.renderOrder = 5;
  const colCache = {}, col = c => colCache[c] || (colCache[c] = new T.Color(c));
  function puff(x, y, z, vx, vy, vz, size, life, color, grav = 0, grow = 0) { Object.assign(parts[pi], { x, y, z, vx, vy, vz, size, life, max: life, color: col(color), grav, grow }); pi = (pi + 1) % NP; }
  function burst(p, n, colors, sp = 6, size = .5, grav = 12) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); puff(p.x, p.y + 1, p.z, Math.cos(a) * sp * u, sp * (.4 + Math.random() * .7), Math.sin(a) * sp * u, size * (.6 + Math.random() * .7), .5 + Math.random() * .5, colors[i % colors.length], grav); } }
  function stepParts(dt) {
    parts.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; }
      const on = p.life > 0; ps[i] = on ? p.size : 0; if (on) { pp.set([p.x, p.y, p.z], i * 3); pc.set([p.color.r, p.color.g, p.color.b, Math.min(1, p.life / p.max * 1.6)], i * 4); } });
    pg.attributes.position.needsUpdate = pg.attributes.c.needsUpdate = pg.attributes.s.needsUpdate = true; pm.uniforms.px.value = H;
  }

  // ---- 場景切換 ----
  let world, track, race = null, cars = [], hero = null, mode = 'home', clock = 0, count = 0, lastCount = 9, camK = { d: 0, fov: 70, shake: 0 }, endT = 0, beans = [];
  function dispose(o) { o.traverse(x => { if (x.isInstancedMesh) x.dispose(); if (x.geometry && x.geometry !== pg) x.geometry.dispose(); }); }
  function loadWorld(id) {
    if (track && track.def.id === id) return;
    if (world) { world.scene.remove(points); hero = null; clearCars(); dispose(world.scene); world.env.dispose(); world.sun.shadow.map && world.sun.shadow.map.dispose(); }
    track = TRACK.build(by(TRACKS, id)); world = WORLD.build(track, renderer); world.scene.add(points);
  }
  function drop(o) { if (o) { world.scene.remove(o); dispose(o); } }
  function clearCars() { cars.forEach(c => drop(c.o)); cars = []; beans.forEach(drop); beans = []; }
  const myRacer = id => MODELS.racer(by(MONSTERS, id), by(PAINTS, save.paint), by(WHEELS, save.wheel), levelOf(id), by(RIDES, save.ride));
  const HS = 52; // 首頁展示位置
  let shown = save.mon;
  function showHero() { drop(hero); hero = myRacer(shown); world.place(hero, HS, 0); hero.userData.hop = clock; track.items.forEach((it, i) => { world.views[i].visible = Math.abs(track.delta(it.s, HS + 6)) > 16; }); }

  function put(o, k, t, dt) {
    const p = track.pos(k.prog, k.d), u = o.userData; o.position.set(p.x, p.y + k.y, p.z);
    const lean = T.MathUtils.clamp(k.lean || 0, -16, 16); u.yaw = (u.yaw || 0) + (-lean * .021 - (u.yaw || 0)) * Math.min(1, dt * 10);
    o.rotation.set(-Math.atan(p.slope), Math.atan2(p.tx, p.tz) + u.yaw + (k.spin > 0 ? k.spin / .8 * 6.283 : 0), 0, 'YXZ');
    const g = 1 + Math.min(1, k.giant * 2) * .75; u.g = (u.g || 1) + (g - (u.g || 1)) * Math.min(1, dt * 9); o.scale.setScalar(u.g);
    u.roll = (u.roll || 0) + k.v * dt / .46; for (const w of u.kart.userData.wheels) { w.w.rotation.x = u.roll / w.size; if (w.front) w.piv.rotation.y = -lean * .03; }
    const run = k.v / 33; u.kart.position.y = Math.abs(Math.sin(t * 21 + k.i)) * .04 * run; u.body.rotation.z = lean * .022; u.body.rotation.x = k.boost > 0 ? -.14 : 0; u.body.position.y = u.seat + Math.sin(t * 15 + k.i) * .035;
    MODELS.animate(u.body, t + k.i, Math.min(1.4, run));
    if (k.shield > 0 || k.frozen > 0) {
      if (!u.shell) { u.shell = new T.Mesh(new T.SphereGeometry(2.15, 24, 16), new T.MeshStandardMaterial({ transparent: true, opacity: .32, roughness: .05, emissive: '#1a6aa0', depthWrite: false })); u.shell.position.y = 1.2; o.add(u.shell); }
      u.shell.material.color.set(k.frozen > 0 ? '#e4fbff' : '#4fd6ff'); u.shell.material.opacity = k.frozen > 0 ? .62 : .3; u.shell.scale.setScalar(1 + Math.sin(t * 8) * .03);
    }
    if (u.shell) u.shell.visible = k.shield > 0 || k.frozen > 0;
    if (mode === 'race' && !k.player && track.delta(k.prog, race.player.prog) < -3.4) return; // 鏡頭附近不噴煙
    const back = -1.9 * u.g, ex = p.x + p.tx * back, ez = p.z + p.tz * back;
    if (k.boost > 0) for (const s of [-.42, .42]) puff(ex - p.tz * s, p.y + k.y + .75, ez + p.tx * s, p.tx * k.v * .55, 1, p.tz * k.v * .55, 1.15, .24, Math.random() < .5 ? '#ffe45c' : k.special === 'dash' ? '#ff4b2b' : '#ff8a2e', 0, -2.6);
    else if (k.v > 20 && Math.random() < dt * 9) puff(ex, p.y + .4, ez, p.tx * 12, 1.1, p.tz * 12, .4, .26, '#d9d3e2', 0, .8);
    if (Math.abs(lean) > 10 && k.y < .3 && Math.random() < dt * 40) puff(ex - p.tz * Math.sign(lean) * -.9, p.y + .25, ez + p.tx * Math.sign(lean) * -.9, p.tx * 8, 2, p.tz * 8, .5, .4, '#f5efe4', 0, 1.6);
    if (k.fly > 0) puff(p.x + (Math.random() - .5) * 2.6, p.y + k.y, p.z + (Math.random() - .5) * 2.6, 0, -4, 0, .4, .4, '#c9fff4');
    if (k.magnet > 0 && Math.random() < .5) { const a = t * 9; puff(p.x + Math.cos(a) * 2.6, p.y + 1.2, p.z + Math.sin(a) * 2.6, p.tx * k.v * .8, 0, p.tz * k.v * .8, .42, .35, '#ffe45c'); }
  }

  function chase(k, dt, snap) {
    const f = snap ? 1 : Math.min(1, dt * 6); camK.d += (k.d * .8 - camK.d) * f; camK.s = snap || camK.s === undefined ? k.prog : camK.s + (k.prog - camK.s) * Math.min(1, dt * 14);
    camK.fov += ((k.boost > 0 ? 82 : 69) - camK.fov) * Math.min(1, dt * 4); camK.shake = Math.max(0, camK.shake - dt * 2);
    const a = track.pos(camK.s - 9.2, camK.d), me = track.pos(k.prog, camK.d), b = track.pos(k.prog + 13, camK.d * .75), y = me.y + 6.1 + k.y * .5 + (k.giant > 0 ? 1.3 : 0); camK.y = snap || camK.y === undefined ? y : camK.y + (y - camK.y) * Math.min(1, dt * 7);
    const sh = camK.shake * .3; cam.position.set(a.x + (Math.random() - .5) * sh, Math.max(camK.y, a.y + 3) + (Math.random() - .5) * sh, a.z); cam.up.set(0, 1, 0); cam.lookAt(b.x, b.y + .6, b.z); cam.fov = camK.fov; cam.updateProjectionMatrix();
  }

  // ---- 畫面流程 ----
  const SCREENS = ['home', 'hud', 'paused', 'result', 'sheet'], show = (...a) => SCREENS.forEach(s => { $(s).hidden = !a.includes(s); });
  let busy = false;
  function wipe(fn) { if (busy) return; busy = true; $('fade').classList.add('on'); setTimeout(() => { try { fn(); } finally { busy = false; requestAnimationFrame(() => requestAnimationFrame(() => $('fade').classList.remove('on'))); } }, 360); }
  function home() {
    mode = 'home'; race = null; clearCars(); AUDIO.engine(false); loadWorld(save.track); shown = save.mon; showHero(); show('home'); paint(); AUDIO.play('home');
  }
  function paint() {
    const m = by(MONSTERS, shown), own = save.mons.includes(m.id); document.querySelectorAll('.stars').forEach(e => { e.textContent = save.stars; });
    $('mtype').textContent = m.type; $('mtype').style.background = m.color; $('mname').textContent = m.name; $('mmove').textContent = '絕招：' + m.move; $('mlevel').innerHTML = AT.map((_, i) => `<svg class="${i < levelOf(m.id) ? 'got1' : ''}"><use href="#i-star"/></svg>`).join('');
    const g = $('go'); g.className = 'go' + (own ? '' : save.stars >= m.price ? ' buy' : ' buy poor'); g.innerHTML = own ? '出發' : `<svg><use href="#i-star"/></svg>${m.price} 解鎖`;
    document.querySelectorAll('.modes button').forEach(b => { b.classList.toggle('on', (b.dataset.easy === '1') === save.easy); b.setAttribute('aria-pressed', (b.dataset.easy === '1') === save.easy); });
    document.body.classList.toggle('muted', save.mute);
  }
  function cycle(d) { const i = MONSTERS.findIndex(m => m.id === shown); shown = MONSTERS[(i + d + MONSTERS.length) % MONSTERS.length].id; const m = by(MONSTERS, shown); if (save.mons.includes(shown)) { save.mon = shown; store(); } showHero(); paint(); AUDIO.fx('tap'); AUDIO.say(m.name); }
  function spend(n) { if (save.stars < n) { AUDIO.fx('no'); AUDIO.say(`還差${n - save.stars}顆星星，去比賽就有喔`); return false; } save.stars -= n; AUDIO.fx('buy'); return true; }

  function start() {
    mode = 'race'; track.items.forEach((it, i) => { world.views[i].visible = true; }); drop(hero); hero = null; clearCars(); loadWorld(save.track);
    const me = by(MONSTERS, save.mon), foes = MONSTERS.filter(m => m !== me).sort(() => Math.random() - .5).slice(0, 5), list = [me, ...foes];
    race = new RACE.Race({ track, racers: list, easy: save.easy });
    const rides = RIDES.filter(x => x.id !== save.ride).sort(() => Math.random() - .5); // 對手開不同的車
    cars = list.map((m, i) => { const o = i ? MODELS.racer(m, null, WHEELS[i % WHEELS.length], Math.min(levelOf(me.id), 1 + i % 3), rides[i]) : myRacer(m.id); world.scene.add(o); return { o, k: race.karts[i], m }; });
    count = 3.6; lastCount = 9; endT = 0; camK = { d: race.player.d, fov: 69, shake: 0 }; input.clear(); keys.clear();
    $('ptype').textContent = me.type; $('power').style.setProperty('--c', me.color); show('hud'); drawMapBase(); AUDIO.play(save.track); hud();
  }
  function big(text, small) { const b = $('big'); b.className = ''; b.textContent = text; void b.offsetWidth; b.className = 'pop' + (small ? ' text' : ''); }

  let mapBase, mapF; const mctx = $('map').getContext('2d');
  function drawMapBase() {
    const xs = track.S.map(p => p.x), zs = track.S.map(p => p.z), x0 = Math.min(...xs), z0 = Math.min(...zs), s = 144 / Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0), ox = (176 - (Math.max(...xs) - x0) * s) / 2, oz = (176 - (Math.max(...zs) - z0) * s) / 2;
    mapF = p => [ox + (p.x - x0) * s, oz + (p.z - z0) * s]; mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = 176; const g = mapBase.getContext('2d'); g.beginPath(); track.S.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...mapF(p))); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#2a2140'; g.lineWidth = 19; g.stroke(); g.strokeStyle = '#fffaf0'; g.lineWidth = 10; g.stroke();
  }
  let hudT = 0;
  function hud() {
    const k = race.player, r = race.rank(k); $('place').textContent = r; $('place').className = r === 1 ? 'first' : ''; $('lap').textContent = `第 ${Math.min(race.laps, Math.max(1, k.lap + 1))} / ${race.laps} 圈`; $('got').textContent = k.stars;
    $('ring').style.strokeDashoffset = 327 * (1 - k.charge); $('power').classList.toggle('ready', k.charge >= 1 && !k.place);
    mctx.clearRect(0, 0, 176, 176); mctx.drawImage(mapBase, 0, 0); for (const c of [...cars].reverse()) { const [x, y] = mapF(track.pos(c.k.prog, 0)); mctx.beginPath(); mctx.arc(x, y, c.k.player ? 13 : 8, 0, 7); mctx.fillStyle = c.k.player ? '#ff5a5f' : c.m.color; mctx.fill(); mctx.lineWidth = 4; mctx.strokeStyle = c.k.player ? '#fff' : '#2a2140'; mctx.stroke(); }
  }
  function events() {
    for (const e of race.events) {
      const me = e.k && e.k.player, p = e.k && track.pos(e.k.prog, e.k.d); if (p) p.y += e.k.y;
      if (e.t === 'star') { AUDIO.fx('star'); burst(p, 8, ['#ffe45c', '#ffffff'], 7, .4); }
      else if (e.t === 'pad' && me) { AUDIO.fx('pad'); camK.shake = .5; }
      else if (e.t === 'special') { const m = cars[e.k.i].m; if (m.special === 'stomp') { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, c = Math.cos(a), z = Math.sin(a); if (c * p.tx + z * p.tz < .05) continue; puff(p.x, p.y + .4, p.z, c * 20 + p.tx * 26, 1.2, z * 20 + p.tz * 26, .8, .45, i % 2 ? '#ffcf7a' : '#fff3dc', 0, 1); } if (me) AUDIO.fx('stomp'); } burst(p, 26, [m.color, '#ffffff', '#ffe45c'], 10, .7, 8); if (me) { AUDIO.fx('special'); big(m.move, true); AUDIO.say(m.move); camK.shake = .8; } }
      else if (e.t === 'hit') { if (e.kind === 'stomp') burst(p, 10, ['#e8c98e', '#ffffff'], 6, .8, 6); burst(p, 14, ['#ffffff', '#ffd23f', '#ff7a4f'], 8, .55); if (me) { AUDIO.fx('hit'); camK.shake = 1; } }
      else if (e.t === 'zapped' || e.t === 'frozen') { if (e.t === 'zapped') for (let i = 0; i < 16; i++) puff(p.x + (Math.random() - .5) * .9, p.y + 2 + i * .8, p.z + (Math.random() - .5) * .9, 0, 0, 0, 1.1, .35, i % 2 ? '#fff06a' : '#ffffff'); else burst(p, 14, ['#c9f3ff', '#ffffff'], 6, .6); if (me || race.player.special === 'zap') AUDIO.fx('zap'); }
      else if (e.t === 'bump') { AUDIO.fx('bump'); camK.shake = Math.max(camK.shake, .35); }
      else if (e.t === 'lap' && me) { AUDIO.fx('lap'); const last = e.lap === race.laps - 1, s = last ? '最後一圈' : `第 ${e.lap + 1} 圈`; big(s, true); AUDIO.say(s); }
      else if (e.t === 'finish' && me) { AUDIO.fx('win'); big('終點', true); endT = 2.2; for (let i = 0; i < 90; i++) puff(p.x + (Math.random() - .5) * 18 + p.tx * 14, p.y + 6 + Math.random() * 7, p.z + (Math.random() - .5) * 18 + p.tz * 14, 0, -2, 0, .55, 3, ['#ff5d6c', '#ffd23f', '#4fc18b', '#35a8f0', '#ffffff'][i % 5], 1); }
    }
    race.events.length = 0;
    while (beans.length < race.beans.length) { const b = MODELS.solid([[MODELS.G.ball(12, 10), '#6cc240', { s: .8, c2: '#d2f78c' }]]); world.scene.add(b); beans.push(b); }
    beans.forEach((o, i) => { const b = race.beans[i]; o.visible = !!b; if (b) { const p = track.pos(b.s, b.d); o.position.set(p.x, p.y + .75, p.z); } });
  }
  function finish() {
    mode = 'result'; endT = 0; AUDIO.engine(false); const p = race.player.place, win = PRIZE[p - 1] + Math.floor(race.player.stars / 3); save.stars += win; const news = [], mine = cars[0].m, old = levelOf(mine.id); save.runs[mine.id] = (save.runs[mine.id] || 0) + 1;
    if (levelOf(mine.id) > old) { news.push(`${mine.name}長大了`); drop(cars[0].o); cars[0].o = myRacer(mine.id); world.scene.add(cars[0].o); put(cars[0].o, race.player, clock, .01); burst(cars[0].o.position, 80, [mine.color, '#ffffff', '#ffe45c'], 12, .7, 7); }
    const i = TRACKS.findIndex(t => t.id === track.def.id), nx = TRACKS[i + 1]; if (nx && !save.tracks.includes(nx.id)) { save.tracks.push(nx.id); news.push('新賽道：' + nx.name); }
    if (!save.best[track.def.id] || p < save.best[track.def.id]) save.best[track.def.id] = p; const mon = MONSTERS.find(m => !save.mons.includes(m.id) && m.price <= save.stars); if (mon) news.push(`可以解鎖${mon.name}了`); store();
    $('rplace').textContent = p; $('prize').textContent = '+' + win; $('news').textContent = news.join('　'); $('board').innerHTML = race.order().map((k, n) => { const m = cars[k.i].m; return `<li class="${k.player ? 'me' : ''}">${n + 1}<i style="background:${m.color}"></i>${m.name}</li>`; }).join('');
    show('result'); AUDIO.play('home'); AUDIO.say(`${p === 1 ? '太棒了' : '好厲害'}，第${p}名，得到${win}顆星星。${news.join('，')}`);
  }

  // ---- 賽道與換裝面板 ----
  const cost = n => `<span class="cost"><svg><use href="#i-star"/></svg>${n}</span>`;
  function shape(def) { const t = TRACK.build(def), m = Math.max(...t.S.map(p => Math.max(Math.abs(p.x), Math.abs(p.z)))) + 14, d = 'M' + t.S.filter((_, i) => i % 4 === 0).map(p => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`).join('L') + 'Z'; return `<svg class="shape" viewBox="${-m} ${-m} ${m * 2} ${m * 2}"><path d="${d}" fill="none" stroke="#2a2140" stroke-width="34" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="18" stroke-linejoin="round"/></svg>`; }
  // 選手大頭照：用同一套模型即時拍照，等級改變時重拍
  const photos = {};
  function photo(m, ride) { // ride：車庫用，拍目前的顏色和輪胎
    const lv = levelOf(m.id), key = [m.id, lv, ride ? ride.id + save.paint + save.wheel : ''].join(); if (photos[key]) return photos[key];
    const N = 224, sc = new T.Scene(), c = new T.PerspectiveCamera(ride ? 26 : 22, 1, .1, 50), o = ride ? MODELS.racer(m, by(PAINTS, save.paint), by(WHEELS, save.wheel), 1, ride) : MODELS.racer(m, null, null, lv), l = new T.DirectionalLight('#fff1cf', 2.1), rt = new T.WebGLRenderTarget(N, N, { samples: 4 });
    if (ride) o.userData.body.visible = false; o.rotation.y = ride ? -.75 : -.32; MODELS.animate(o.userData.body, .4, .2); l.position.set(3, 6, 6); sc.add(o, l, new T.HemisphereLight('#d8efff', '#b48a70', 1.7)); c.position.set(0, ride ? 4.2 : 2.7, 9.6); c.lookAt(0, ride ? .95 : 1.55, 0);
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, c); const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); renderer.setRenderTarget(null); renderer.setClearColor(0, 1); rt.dispose(); dispose(o);
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4, al = px[a + 3] / 255 || 1; for (let i = 0; i < 3; i++) im.data[b + i] = 255 * Math.pow(Math.min(1, px[a + i] / 255 / al), 1 / 2.2); im.data[b + 3] = px[a + 3]; }
    g.putImageData(im, 0, 0); return photos[key] = cv;
  }
  function sheet(kind) {
    $('sheetTitle').textContent = { tracks: '選賽道', garage: '換裝', team: '選選手' }[kind]; $('sheet').dataset.kind = kind; paint();
    if (kind === 'team') {
      $('sheetBody').innerHTML = '<div class="team">' + MONSTERS.map(m => { const own = save.mons.includes(m.id); return `<button data-mon="${m.id}" class="${own ? '' : 'locked'} ${shown === m.id ? 'on' : ''}" style="background:linear-gradient(${m.color}aa,#fffaf0 78%)"><span class="badge" style="background:${m.dark}">${m.type}</span>${own ? '' : cost(m.price)}<span class="pic"></span>${m.name}<small>${m.move}</small></button>`; }).join('') + '</div>';
      document.querySelectorAll('.team .pic').forEach((e, i) => e.replaceWith(photo(MONSTERS[i])));
    } else if (kind === 'tracks') $('sheetBody').innerHTML = '<div class="tracks">' + TRACKS.map(t => { const ok = save.tracks.includes(t.id); return `<button class="tcard ${ok ? '' : 'locked'} ${save.track === t.id ? 'on' : ''}" data-track="${t.id}" style="background:linear-gradient(${t.pal.skyTop},${t.pal.skyLow} 48%,${t.pal.ground} 49%,${t.pal.ground2})">${shape(t)}${ok ? '' : '<span class="lk"><svg><use href="#i-lock"/></svg></span>'}${save.best[t.id] ? `<span class="best">最佳第 ${save.best[t.id]} 名</span>` : ''}${t.name}</button>`; }).join('') + '</div>';
    else { const m = by(MONSTERS, save.mon), row = (list, key, own, style) => '<div class="sw">' + list.map(x => `<button data-kind="${key}" data-id="${x.id}" class="${save[key] === x.id ? 'on' : ''}"><i style="background:${style(x)}"></i>${x.name}${save[own].includes(x.id) ? '' : cost(x.price)}</button>`).join('') + '</div>';
      $('sheetBody').innerHTML = '<h3>車子</h3><div class="team">' + RIDES.map(x => `<button data-kind="ride" data-id="${x.id}" class="${save.ride === x.id ? 'on' : ''} ${save.rides.includes(x.id) ? '' : 'locked'}"><span class="pic"></span>${save.rides.includes(x.id) ? '' : cost(x.price)}${x.name}</button>`).join('') + '</div><h3>車色</h3>' + row(PAINTS, 'paint', 'paints', x => x.color || by(RIDES, save.ride).color || m.kart) + '<h3>輪胎</h3>' + row(WHEELS, 'wheel', 'wheels', x => `radial-gradient(${x.hub} 38%,${x.tire} 40%,${x.tire} 58%,${x.tread || x.tire} 60%)`);
      document.querySelectorAll('.team .pic').forEach((e, i) => e.replaceWith(photo(m, RIDES[i]))); }
    show('home', 'sheet');
  }
  $('sheetBody').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mon) { // 已擁有直接換上；未擁有先看看，回首頁按解鎖
      const m = by(MONSTERS, b.dataset.mon), own = save.mons.includes(m.id); shown = m.id; if (own) { save.mon = m.id; store(); } AUDIO.fx('tap'); AUDIO.say(own ? `${m.name}，出發吧` : `${m.name}，需要${m.price}顆星星`); showHero(); show('home'); paint(); return;
    }
    if (b.dataset.track) { const t = by(TRACKS, b.dataset.track); if (!save.tracks.includes(t.id)) { AUDIO.fx('no'); AUDIO.say('先跑完前一條賽道喔'); return; } AUDIO.fx('tap'); AUDIO.say(t.name); if (t.id === save.track) return; save.track = t.id; store(); wipe(() => { loadWorld(t.id); showHero(); show('home'); }); return; }
    const list = { paint: PAINTS, wheel: WHEELS, ride: RIDES }[b.dataset.kind], own = b.dataset.kind + 's', x = by(list, b.dataset.id); if (!save[own].includes(x.id)) { if (!spend(x.price)) return; save[own].push(x.id); } else AUDIO.fx('tap');
    save[b.dataset.kind] = x.id; store(); AUDIO.say(x.name); const top = document.querySelector('#sheet .panel').scrollTop; showHero(); sheet('garage'); document.querySelector('#sheet .panel').scrollTop = top;
  };

  const tap = (id, fn) => { $(id).onclick = () => { AUDIO.init(); fn(); }; };
  tap('prev', () => cycle(-1)); tap('next', () => cycle(1)); tap('who', () => { AUDIO.fx('tap'); AUDIO.say('選一位選手'); sheet('team'); });
  tap('openTracks', () => { AUDIO.fx('tap'); sheet('tracks'); }); tap('openGarage', () => { AUDIO.fx('tap'); shown = save.mon; showHero(); sheet('garage'); }); tap('closeSheet', () => { AUDIO.fx('tap'); show('home'); paint(); });
  tap('mute', () => { save.mute = !save.mute; AUDIO.mute(save.mute); store(); paint(); }); document.querySelectorAll('.modes button').forEach(b => { b.onclick = () => { AUDIO.init(); save.easy = b.dataset.easy === '1'; store(); paint(); AUDIO.fx('tap'); AUDIO.say(save.easy ? '輕鬆，車子會幫忙轉彎' : '普通，要自己轉彎喔'); }; });
  tap('go', () => { const m = by(MONSTERS, shown); if (!save.mons.includes(m.id)) { if (!spend(m.price)) return; save.mons.push(m.id); save.mon = m.id; store(); paint(); hero.userData.hop = clock; burst(hero.position, 60, ['#ff5d6c', '#ffd23f', '#4fc18b', '#35a8f0'], 11, .5); AUDIO.say(`${m.name}加入了`); return; } save.mon = m.id; store(); AUDIO.fx('tap'); wipe(start); });
  const pause = () => { if (mode !== 'race' || endT) return; mode = 'paused'; AUDIO.engine(false); show('hud', 'paused'); }; tap('pause', pause);
  tap('resume', () => { mode = 'race'; input.clear(); steerUI(); show('hud'); }); tap('restart', () => wipe(start)); tap('quit', () => wipe(home)); tap('again', () => wipe(start)); tap('toHome', () => wipe(home));

  // ---- 操作：按住左右半邊轉彎，可多指 ----
  const input = new Map(), keys = new Set(), side = e => e.clientX < innerWidth / 2 ? -1 : 1;
  function steer() { let v = 0; for (const s of input.values()) v = s; if (keys.has('ArrowLeft')) v = -1; if (keys.has('ArrowRight')) v = 1; return v; }
  function steerUI() { const s = steer(); document.querySelector('.hint.left').classList.toggle('on', s < 0); document.querySelector('.hint.rightH').classList.toggle('on', s > 0); }
  addEventListener('pointerdown', e => { AUDIO.init(); if (mode !== 'race' || e.target.closest('button')) return; input.set(e.pointerId, side(e)); steerUI(); });
  addEventListener('pointermove', e => { if (input.has(e.pointerId)) { input.set(e.pointerId, side(e)); steerUI(); } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { input.delete(e.pointerId); steerUI(); });
  $('power').addEventListener('pointerdown', () => { if (mode === 'race' && count <= 0) race.use(race.player); });
  addEventListener('keydown', e => { keys.add(e.key); if (e.key === ' ' && mode === 'race' && count <= 0) { e.preventDefault(); race.use(race.player); } if (e.key === 'Escape') pause(); steerUI(); }); addEventListener('keyup', e => { keys.delete(e.key); steerUI(); }); addEventListener('contextmenu', e => e.preventDefault());
  const hide = () => { pause(); AUDIO.pause(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else AUDIO.resume(); });
  // Android 返回鍵；回傳 false 表示離開 App
  window.onBack = () => { if (!$('sheet').hidden) { show('home'); paint(); return true; } if (mode === 'race') { pause(); return true; } if (mode === 'paused' || mode === 'result') { wipe(home); return true; } return false; };

  // ---- 主迴圈 ----
  let last = 0, acc = 0, slowT = 0, frames = 0; const STEP = 1 / 60;
  function tick(now) {
    requestAnimationFrame(tick); const real = Math.max(0, (now - last) / 1000), dt = Math.min(.1, real); last = now; if (mode === 'paused') return; clock += dt; frame(dt);
    // 手機跑不動時自動降低解析度
    if (!window.__still && real < .5) { slowT += real; if (++frames === 60) { if (slowT / 60 > 1 / 42 && ratio > 1) { ratio = Math.max(1, ratio - .25); resize(); } else if (slowT / 60 > 1 / 36) post.on = false; slowT = frames = 0; } }
  }
  const focus = new T.Vector3(); let rush = 0, showT = 0; // showT：煙火間隔
  function frame(dt) {
    if (mode === 'race') {
      if (count > 0) { count -= dt; const n = Math.ceil(count); if (n !== lastCount && n <= 3) { lastCount = n; if (n > 0) { big(n); AUDIO.fx('count'); } else { big('衝', false); AUDIO.fx('go'); AUDIO.say('出發'); } } }
      else { acc = Math.min(acc + dt, .1); race.player.steer = steer(); while (acc >= STEP) { race.step(STEP); acc -= STEP; } events(); }
      AUDIO.engine(true, race.player.v, race.player.boost > 0); if ((hudT -= dt) < 0) { hudT = .1; hud(); }
      if (endT > 0 && (endT -= dt) <= 0) finish();
    } else if (mode === 'result') { if ((showT -= dt) < 0) { showT = .55; const p = track.pos(race.player.prog - 26 - Math.random() * 14, (Math.random() - .5) * 26); p.y += 9 + Math.random() * 9; const c = ['#ff5d8f', '#ffd23f', '#5fd36a', '#4fc3ff', '#b98cff', '#ff9a3c'][Math.floor(Math.random() * 6)]; for (let i = 0; i < 46; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u), v = 9 + Math.random() * 2; puff(p.x, p.y, p.z, Math.cos(a) * q * v, u * v, Math.sin(a) * q * v, .85, 1.1, i % 4 ? c : '#ffffff', 5, -.4); } AUDIO.fx('bang'); } race.step(Math.min(dt, .03)); race.events.length = 0; }
    if (race) for (const c of cars) { put(c.o, c.k, clock, dt); const gap = track.delta(c.k.prog, race.player.prog); c.o.visible = c.k.player || (mode === 'result' ? gap < -5 || gap > 18 : gap > -3.4); } // 靠近鏡頭的車不顯示，避免擋住主角
    if (mode === 'home' && hero) {
      const u = hero.userData, h = Math.max(0, 1 - (clock - u.hop) * 2.2); hero.position.y = track.pos(HS, 0).y + Math.abs(Math.sin(h * 6.28)) * h * 2; hero.rotation.y = Math.atan2(track.at(HS).tx, track.at(HS).tz) + Math.sin(clock * .55) * .55 - .45; MODELS.animate(u.body, clock, .3); u.body.scale.set(1.08, 1.08 + Math.sin(clock * 3) * .025, 1.08);
      const c = track.pos(HS + 11.5, .5), m = track.pos(HS, 0), wide = Math.max(0, cam.aspect - .62) * 1.2; cam.position.set(c.x, m.y + 3.2, c.z); cam.fov = 47 - wide * 4; cam.updateProjectionMatrix(); cam.lookAt(m.x, m.y + 1.25, m.z); focus.copy(hero.position);
    } else if (race) {
      const p = cars[0].o.position; focus.copy(p);
      if (mode === 'result') { const a = clock * .35, k = race.player, t = track.at(k.prog); cam.fov = 62; cam.position.set(p.x + t.tx * 10 + Math.sin(a) * 2, p.y + 3.4, p.z + t.tz * 10 + Math.cos(a) * 2); cam.lookAt(p.x, p.y - .5, p.z); cam.updateProjectionMatrix(); } else chase(race.player, dt, camK.s === undefined);
    }
    stepParts(dt); world.update(clock, cam, focus, race, H); rush += ((mode === 'race' && race.player.boost > 0 ? 1 : 0) - rush) * Math.min(1, dt * 6); post.render(world.scene, cam, clock, rush);
  }
  window.GAME = { save, frame, start, home, get race() { return race; }, get mode() { return mode; }, stats() { const i = renderer.info; i.autoReset = false; i.reset(); frame(.016); const o = { calls: i.render.calls, tris: i.render.triangles }; i.autoReset = true; return o; }, skip() { count = 0; }, reload(id) { save.track = id; } };
  AUDIO.mute(save.mute); if (!save.tracks.includes(save.track)) save.track = 'meadow'; resize(); home(); requestAnimationFrame(t => { last = t; tick(t); });
})();
