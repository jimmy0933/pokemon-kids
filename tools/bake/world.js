// 裝飾造型與地面、路面貼圖
(function (root) {
  'use strict';
  const T = THREE, { G } = MODELS;
const canvasTex = (w, h, f) => { const k = 2, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); f(g, w, h); return c; }; // 兩倍解析度

  // 各種裝飾（合併成單一幾何，再用 InstancedMesh 大量擺放）
  const tree = (a, b, trunk = '#9a6a3f') => [[G.cyl(.32, .5, 2.4, 9), trunk, { p: [0, 1.2, 0] }], [G.ball(14, 10), a, { p: [0, 3.6, 0], s: [1.9, 1.8, 1.9], c2: b }], [G.ball(12, 9), a, { p: [1.15, 2.9, .3], s: 1.15, c2: b }], [G.ball(12, 9), a, { p: [-1.1, 3, -.3], s: 1.25, c2: b }], [G.ball(12, 9), a, { p: [.1, 4.9, .1], s: 1.15, c2: b }]];
  const pine = (a, b) => [[G.cyl(.25, .4, 1.4, 8), '#7a5a4a', { p: [0, .7, 0] }], ...[[2, 2.4, 2.1], [1.6, 2.2, 3.5], [1.1, 2, 4.8]].flatMap(([r, h, y]) => [[G.cone(r, h, 12), a, { p: [0, y, 0], c2: b }], [G.cone(r * .72, h * .6, 12), '#ffffff', { p: [0, y + h * .24, 0] }]])];
  const petals = (c, y, r) => [...Array(5)].map((_, i) => [G.ball(5, 4), c, { p: [Math.sin(i * 1.257) * r, y, Math.cos(i * 1.257) * r], s: [r * .8, r * .4, r * .8] }]);
  const PROPS = {
    grass: [...Array(9)].map((_, i) => [G.cone(.09, .75 + i % 3 * .22, 4), '#3f9f3d', { p: [Math.sin(i * 2.4) * (.15 + i * .07), .36, Math.cos(i * 2.4) * (.15 + i * .07)], r: [Math.cos(i * 2.4) * .32, 0, -Math.sin(i * 2.4) * .32], c2: '#c2f070' }]),
    reed: [...Array(8)].map((_, i) => [G.cone(.08, 1 + i % 3 * .25, 4), '#b59a4a', { p: [Math.sin(i * 2.4) * .3, .48, Math.cos(i * 2.4) * .3], r: [Math.cos(i * 2.4) * .3, 0, -Math.sin(i * 2.4) * .3], c2: '#e6e08a' }]),
    tree: tree('#2f9d46', '#8fe05a'), tree2: tree('#f08a3c', '#ffd766'), pinkTree: tree('#f177a8', '#ffd0e4', '#80523f'),
    bush: [[G.ball(12, 9), '#3fa648', { p: [0, .5, 0], s: [1.2, .95, 1], c2: '#9be468' }], [G.ball(12, 9), '#3fa648', { p: [.95, .35, .2], s: .75, c2: '#9be468' }], [G.ball(8, 6), '#ff6f8f', { p: [.2, 1.2, .7], s: .18 }], [G.ball(8, 6), '#ffd23f', { p: [-.6, .9, .7], s: .17 }]],
    flowers: [[0, 0, '#ff7eb2'], [.9, .4, '#ffffff'], [-.7, .6, '#ffd23f'], [.2, -.9, '#b48cff']].flatMap(([x, z, c]) => [[G.cyl(.04, .05, .7, 5), '#3d9440', { p: [x, .35, z] }], ...petals(c, .72, .22).map(q => [q[0], q[1], { ...q[2], p: [q[2].p[0] + x, .72, q[2].p[2] + z] }]), [G.ball(6, 4), '#ffb52e', { p: [x, .78, z], s: .15 }]]),
    mill: [[G.cyl(1.1, 1.8, 7, 14), '#fff4e0', { p: [0, 3.5, 0], c2: '#ffffff' }], [G.cone(1.6, 1.9, 14), '#ff6b5e', { p: [0, 7.9, 0], c2: '#ff9b76' }], [G.box(.9, 1.6, .3, .1), '#a86a42', { p: [0, .8, 1.7] }], [G.ball(10, 8), '#5fc5ee', { p: [0, 4.4, 1.35], s: [.42, .5, .2] }], ...[0, 1, 2, 3].map(i => [G.box(.7, 4.2, .12, .05), '#ffffff', { p: [Math.sin(i * 1.571 + .4) * 2.3, 6.6 + Math.cos(i * 1.571 + .4) * 2.3, 1.75], r: [0, 0, -i * 1.571 - .4], c2: '#ffd9a8' }]), [G.ball(10, 8), '#ffd23f', { p: [0, 6.6, 1.8], s: .35 }]],
    fence: [[G.box(.25, 1.2, .25, .06), '#ffffff', { p: [-1.4, .6, 0] }], [G.box(.25, 1.2, .25, .06), '#ffffff', { p: [1.4, .6, 0] }], [G.box(3.6, .2, .14, .05), '#fff4e0', { p: [0, .9, 0] }], [G.box(3.6, .2, .14, .05), '#fff4e0', { p: [0, .45, 0] }]],
    palm: [...[0, 1, 2, 3, 4].map(i => [G.cyl(.26 - i * .02, .34 - i * .02, 1.15, 9), i % 2 ? '#b98350' : '#cf9a63', { p: [i * i * .06, .5 + i * 1.02, 0], r: [0, 0, -.06 * i] }]), ...[...Array(8)].map((_, i) => { const a = i * .785; return [G.ball(12, 8), '#239a55', { p: [1 + Math.sin(a) * 1.45, 5.3, Math.cos(a) * 1.45], s: [.42, .14, 1.65], r: [.36, a, 0], c2: '#7fe06b' }]; }), ...[0, 2.1, 4.2].map(a => [G.ball(10, 8), '#8a5a35', { p: [1 + Math.sin(a) * .32, 4.95, Math.cos(a) * .32], s: .28 }])],
    umbrella: [[G.cyl(.08, .08, 3.4, 8), '#ffffff', { p: [0, 1.7, 0] }], ...[...Array(8)].map((_, i) => [new T.SphereGeometry(1, 4, 6, i * .785, .785, 0, 1.15), i % 2 ? '#ffffff' : '#ff6478', { p: [0, 2.4, 0], s: [2.2, 1.25, 2.2] }]), [G.box(1.1, .16, 2.4, .06), '#35c4e8', { p: [1.7, .15, 0] }]],
    shell: [[G.ball(14, 10), '#ff9fb0', { p: [0, .5, 0], s: [1, .8, .5], c2: '#fff0e8' }], ...[-.6, -.3, 0, .3, .6].map(x => [G.ball(8, 6), '#ffd6d6', { p: [x * .9, .58, .35], s: [.12, .55, .16], r: [0, 0, -x * .6] }])],
    star: [[G.star(.9, .45, .25), '#ff8a4f', { p: [0, .35, 0], r: [-1.2, 0, .3], c2: '#ffc07a' }]],
    castle: [[G.box(4, 2, 4, .2), '#e8bd72', { p: [0, 1, 0], c2: '#ffe3a3' }], ...[[-2, -2], [2, -2], [-2, 2], [2, 2]].flatMap(([x, z]) => [[G.cyl(.8, 1, 3.4, 12), '#e8bd72', { p: [x, 1.7, z], c2: '#ffe3a3' }], [G.cone(1.05, 1.4, 12), '#ff7d6b', { p: [x, 4.1, z] }]]), [G.cyl(1, 1.2, 4.8, 12), '#eec57c', { p: [0, 2.4, 0], c2: '#ffe9b5' }], [G.cone(1.35, 1.9, 12), '#35c4e8', { p: [0, 5.7, 0] }]],
    rockSand: [[G.rock(1.3, 1), '#b89a84', { p: [0, .6, 0], s: [1.2, .9, 1], c2: '#f0d9bd' }], [G.rock(.7, 1), '#a98a78', { p: [1.4, .3, .4], c2: '#e2c8ae' }]],
    spike: [[G.cone(1.5, 5, 6), '#3a2747', { p: [0, 2.4, 0], c2: '#8d5a76' }], [G.cone(.9, 3, 6), '#3a2747', { p: [1.4, 1.4, .4], r: [0, 0, -.2], c2: '#8d5a76' }], [G.cone(.7, 2.1, 6), '#46304f', { p: [-1.2, 1, .5], r: [0, 0, .25], c2: '#9b6680' }]],
    lavaRock: [[G.rock(1.5, 1), '#36253f', { p: [0, .7, 0], c2: '#6d4860' }], ...[[-.6, 1, 1.1, .4], [.7, .8, 1, -.5], [0, 1.6, .7, 1.2], [0, 1.2, -1.1, .2]].map(a => [G.box(.16, .9, .16, .05), '#ff8c2e', { p: [a[0], a[1], a[2]], r: [.4, 0, a[3]] }])],
    crystal: [[0, 0, 1], [.8, .3, .6], [-.7, .2, .7]].map(([x, z, s]) => [new T.OctahedronGeometry(1, 0), '#a02cf0', { p: [x, 1.3 * s, z], s: [.55 * s, 1.7 * s, .55 * s], r: [0, x, x * -.3], c2: '#ff9df0' }]),
    deadTree: [[G.cyl(.2, .5, 3.6, 7), '#3c2943', { p: [0, 1.8, 0] }], [G.cyl(.08, .2, 1.9, 6), '#3c2943', { p: [.7, 3, 0], r: [0, 0, -.9] }], [G.cyl(.08, .2, 1.6, 6), '#3c2943', { p: [-.6, 2.6, 0], r: [0, 0, .9] }], [G.ball(10, 8), '#ff8a3c', { p: [1.5, 3.7, 0], s: .55, c2: '#ffd766' }], [G.ball(10, 8), '#ff6a4a', { p: [-1.3, 3.2, 0], s: .5, c2: '#ffc45c' }], [G.ball(10, 8), '#ff8a3c', { p: [0, 3.9, 0], s: .6, c2: '#ffd766' }]],
    pine: pine('#2b7f86', '#6fc7b4'), pine2: pine('#4b63b8', '#8fb4f2'),
    snowman: [[G.ball(16, 12), '#d8eaff', { p: [0, 1, 0], s: 1.2, c2: '#ffffff' }], [G.ball(16, 12), '#e2efff', { p: [0, 2.7, 0], s: .85, c2: '#ffffff' }], [G.cone(.14, .7, 8), '#ff8a3c', { p: [0, 2.7, 1.05], r: [1.57, 0, 0] }], ...[-.28, .28].map(x => [G.ball(8, 6), '#2a2140', { p: [x, 2.95, .76], s: .1 }]), [G.tor(.74, .17), '#f04a5e', { p: [0, 2.05, 0], r: [1.57, 0, 0] }], [G.cyl(.55, .6, .7, 14), '#6b5cf0', { p: [0, 3.7, 0] }], [G.cyl(.9, .9, .1, 14), '#6b5cf0', { p: [0, 3.36, 0] }]],
    iceRock: [[new T.OctahedronGeometry(1, 0), '#4db3ea', { p: [0, 1.4, 0], s: [.9, 2.2, .9], c2: '#eafcff' }], [new T.OctahedronGeometry(1, 0), '#5cbdf0', { p: [1, .8, .3], s: [.6, 1.3, .6], r: [0, 0, -.3], c2: '#eafcff' }]],
    igloo: [[new T.SphereGeometry(1, 20, 10, 0, 6.3, 0, 1.58), '#c9e2fb', { s: [3, 2.5, 3], c2: '#ffffff' }], [G.cyl(1.1, 1.1, 1.6, 16), '#e6f3ff', { p: [0, .5, 2.8], r: [1.57, 0, 0] }], [G.cyl(.8, .8, 1.7, 16), '#40508f', { p: [0, .5, 2.8], r: [1.57, 0, 0] }]]
  };
  Object.assign(PROPS, THEMES.PROPS);
  // 地面細節（灰階，乘上地形顏色）
  function groundTex(kind) {
    return canvasTex(512, 512, (g, w) => {
      const r = TRACK.rng(9), rnd = (a, b) => a + (b - a) * r(); g.fillStyle = '#ececec'; g.fillRect(0, 0, w, w);
      const wrap = (x, y, m, f) => { for (const dx of [0, x < m ? w : x > w - m ? -w : 0]) for (const dy of [0, y < m ? w : y > w - m ? -w : 0]) { g.save(); g.translate(x + dx, y + dy); f(); g.restore(); if (!dx && !dy) continue; } };
      for (let i = 0; i < 90; i++) { const c = r() < .5 ? 255 : 170, q = rnd(20, 70); wrap(rnd(0, w), rnd(0, w), 70, () => { const l = g.createRadialGradient(0, 0, 0, 0, 0, q); l.addColorStop(0, `rgba(${c},${c},${c},.35)`); l.addColorStop(1, `rgba(${c},${c},${c},0)`); g.fillStyle = l; g.fillRect(-q, -q, q * 2, q * 2); }); }
      if (kind === 'grass') for (let i = 0; i < 2600; i++) wrap(rnd(0, w), rnd(0, w), 16, () => { g.strokeStyle = r() < .55 ? 'rgba(255,255,255,.5)' : 'rgba(70,90,60,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(rnd(-3, 3), -6, rnd(-6, 6), -rnd(8, 15)); g.stroke(); });
      else if (kind === 'sand' || kind === 'snow') { for (let y = 0; y < 16; y++) { g.strokeStyle = y % 2 ? 'rgba(255,255,255,.55)' : 'rgba(120,100,90,.16)'; g.lineWidth = 7; g.beginPath(); for (let x = -10; x <= w + 10; x += 8) g.lineTo(x, y * 32 + 16 + Math.sin(x / w * 12.566 + y) * 8); g.stroke(); } for (let i = 0; i < 700; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.7)' : 'rgba(110,90,80,.22)'; g.fillRect(rnd(0, w), rnd(0, w), 2, 2); } }
      else if (kind === 'sprinkle') { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x * 64, y * 64, 64, 64); } for (let i = 0; i < 150; i++) wrap(rnd(0, w), rnd(0, w), 14, () => { g.rotate(rnd(0, 6)); g.fillStyle = ['#ff9ac0', '#ffe48a', '#a8e8ff', '#c4f2a8'][i % 4]; g.beginPath(); g.roundRect(-8, -3, 16, 6, 3); g.fill(); }); }
      else if (kind === 'tile') for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = 205 + Math.floor(r() * 50); g.fillStyle = `rgb(${c},${c},${c})`; g.beginPath(); g.roundRect(x * 64 + 2, y * 64 + 2, 60, 60, 8); g.fill(); }
      else for (let i = 0; i < 60; i++) wrap(rnd(0, w), rnd(0, w), 40, () => { g.strokeStyle = 'rgba(60,50,80,.3)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); for (let k = 0, x = 0, y = 0; k < 4; k++) g.lineTo(x += rnd(-16, 16), y += rnd(-16, 16)); g.stroke(); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(rnd(-20, 20), rnd(-20, 20), rnd(2, 7), 0, 7); g.fill(); });
    });
  }
  // 路面樣式
  function roadSurface(pal, kind) {
    return canvasTex(512, 512, (g, w, h) => {
      const r = TRACK.rng(4), rnd = (a, b) => a + (b - a) * r(); g.fillStyle = pal.road; g.fillRect(0, 0, w, h);
      const shade = (x, y, a, b, rad, q) => { g.fillStyle = q; g.beginPath(); g.roundRect(x, y, a, b, rad); g.fill(); };
      for (let i = 0; i < 4200; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)'; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
      if (kind === 'cobble') for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { const c = r() < .5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,', px = x * 64 + (y % 2) * 32; shade(px + 3, y * 64 + 3, 58, 58, 16, 'rgba(0,0,0,.17)'); shade(px + 3, y * 64 + 2, 57, 54, 16, pal.road); shade(px + 3, y * 64 + 2, 57, 54, 16, c + rnd(.03, .13) + ')'); shade(px + 10, y * 64 + 7, 40, 8, 4, 'rgba(255,255,255,.13)'); }
      else if (kind === 'wafer') for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { shade(x * 64 + 6, y * 64 + 6, 52, 52, 8, 'rgba(70,25,10,.24)'); shade(x * 64 + 11, y * 64 + 12, 44, 44, 6, 'rgba(255,225,180,.2)'); }
      else if (kind === 'panel') for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { shade(x * 128 + 3, y * 128 + 3, 122, 122, 10, 'rgba(150,170,255,' + rnd(.04, .16) + ')'); for (const [a, b] of [[14, 14], [114, 14], [14, 114], [114, 114]]) { g.fillStyle = 'rgba(200,220,255,.45)'; g.beginPath(); g.arc(x * 128 + a, y * 128 + b, 3.5, 0, 7); g.fill(); } }
      else if (kind === 'shell' || kind === 'dirt') { for (let i = 0; i < 170; i++) { const x = rnd(0, w), y = rnd(12, h - 12), q = rnd(3, 10); g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(x, y + 2, q, q * .75, 0, 0, 7); g.fill(); g.fillStyle = kind === 'shell' ? ['rgba(255,190,210,.7)', 'rgba(255,255,255,.6)', 'rgba(150,235,245,.55)'][i % 3] : 'rgba(255,225,180,.33)'; g.beginPath(); g.ellipse(x, y, q, q * .75, 0, 0, 7); g.fill(); } if (kind === 'dirt') for (const x of [128, 384]) { const l = g.createLinearGradient(x - 44, 0, x + 44, 0); l.addColorStop(0, 'rgba(80,30,10,0)'); l.addColorStop(.5, 'rgba(80,30,10,.22)'); l.addColorStop(1, 'rgba(80,30,10,0)'); g.fillStyle = l; g.fillRect(x - 44, 0, 88, h); } }
      else if (kind === 'ice') { g.lineWidth = 3; for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(255,255,255,.3)'; let x = rnd(20, w - 20), y = rnd(80, h - 80); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += rnd(-22, 22), y += rnd(-18, 18)); g.stroke(); } }
      else for (let i = 0; i < 16; i++) { g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; let x = rnd(30, w - 30), y = rnd(60, h - 60); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rnd(-14, 14), y += rnd(-12, 12)); g.stroke(); }
      if (pal.flat) return;
      const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(0,0,0,.26)'); s.addColorStop(.12, 'rgba(0,0,0,0)'); s.addColorStop(.88, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      g.fillStyle = pal.line || 'rgba(255,255,255,.93)'; g.fillRect(18, 0, 11, h); g.fillRect(w - 29, 0, 11, h); g.beginPath(); g.roundRect(w / 2 - 7, 60, 14, 240, 7); g.fill();
    });
  }

  root.WORLD = { PROPS, groundTex, roadSurface };
})(window);
