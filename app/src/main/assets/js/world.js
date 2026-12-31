// 場景：天空、地形、道路、裝飾、天氣
(function (root) {
  'use strict';
  const T = THREE, { G, merge, solid, C } = MODELS, { SWAY, FAUNA, OBST } = THEMES;
  const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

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
      const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(0,0,0,.26)'); s.addColorStop(.12, 'rgba(0,0,0,0)'); s.addColorStop(.88, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      g.fillStyle = pal.line || 'rgba(255,255,255,.93)'; g.fillRect(18, 0, 11, h); g.fillRect(w - 29, 0, 11, h); g.beginPath(); g.roundRect(w / 2 - 7, 60, 14, 240, 7); g.fill();
    });
  }

  function sky(pal, th) {
    const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C(pal.skyTop) }, b: { value: C(pal.skyLow) }, t: { value: 0 }, au: { value: th.mode || 0 }, moon: { value: th.moon || 0 } },
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 a, b; uniform float t, au, moon;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23)))*43758.5); }
        void main(){ vec3 n = normalize(v); float y = clamp(n.y, 0., 1.); vec3 c = mix(b, a, pow(smoothstep(0., .62, y), .75)); float sd = max(dot(n, normalize(vec3(38.,46.,24.))), 0.);
          if (au < .5) c += vec3(1.,.86,.6)*(pow(sd, 900.)*5. + pow(sd, 40.)*.32 + pow(sd, 7.)*.13);
          if (au > 1.5 && au < 2.5) { float x = atan(n.x, n.z);
            vec2 q = vec2(x*60., n.y*75.), g = floor(q), f = fract(q)-.5; float k = h(g); c += step(.93, k) * smoothstep(.32,.0,length(f)) * smoothstep(.04,.25,n.y) * (.6+.6*sin(t*2.+k*90.)) * mix(vec3(1.,.8,.6), vec3(.7,.9,1.), h(g+3.)) * 1.7;
            float w = n.y - .38 - sin(x*1.5)*.18; c += mix(vec3(.45,.2,.9), vec3(.15,.55,.95), .5+.5*sin(x*2.)) * exp(-w*w*22.) * (.28+.16*sin(x*9.+n.y*14.)) * (1.-moon*.6);
            float md = max(dot(n, normalize(vec3(-.35,.62,-.7))), 0.); c += moon*(smoothstep(.9965,.9972,md)*vec3(1.35,1.25,.95) + pow(md,60.)*vec3(.5,.45,.3)); }
          if (au > 2.5) { float x = atan(n.x, n.z); float ray = pow(max(0., sin(x*9.+t*.18)*.5 + sin(x*17.-t*.24)*.5), 2.); c += vec3(.55,.95,.9) * ray * smoothstep(.05,.7,y) * .42; c += vec3(.8,1.,1.) * pow(y, 5.) * .7; }
          if (au > .5 && au < 1.5) { float x = atan(n.x, n.z);
            for (int i = 0; i < 3; i++) { float f = float(i); float w = .24 + f*.13 + sin(x*(2.+f) + t*.25 + f*2.)*.07; float d = y - w;
              c += mix(vec3(.15,1.,.6), vec3(.75,.3,1.), f*.45) * exp(-max(d,0.)*9.) * smoothstep(-.02,.02,d) * .5 * (.65 + .35*sin(x*22. + t + f*3.)); }
            vec2 g = floor(vec2(x*70., n.y*90.)); c += step(.992, h(g)) * smoothstep(.2,.5,y); }
          gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include') });
    return new T.Mesh(new T.SphereGeometry(620, 32, 20), m);
  }

  function ribbon(track, d0, d1, y0, y1, mat, vRep) {
    const pos = [], uv = [], idx = [], n = track.N;
    for (let i = 0; i <= n; i++) { const p = track.S[i % n]; for (const [d, y, u] of [[d0, y0, 0], [d1, y1, 1]]) { pos.push(p.x - p.tz * d, p.y + y, p.z + p.tx * d); uv.push(u, i / n * vRep); }
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.receiveShadow = true; return m;
  }

  function build(track, renderer) {
    const def = track.def, pal = def.pal, scene = new T.Scene(), R = TRACK.rng(def.seed * 77), upd = [], S = track.S;
    scene.fog = new T.Fog(pal.fog, ...(THEMES.THEMES[def.id].fog || [85, 330])); scene.background = C(pal.fog);
    const th = THEMES.THEMES[def.id], sk = sky(pal, th);
    // 用天空產生反射，車漆與路面會映出環境
    const es = new T.Scene(), floor = new T.Mesh(new T.CircleGeometry(600, 24), new T.MeshBasicMaterial({ color: pal.ground2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -12; es.add(sk, floor);
    const pg = new T.PMREMGenerator(renderer), env = pg.fromScene(es, .02, 1, 1000); pg.dispose(); floor.geometry.dispose(); scene.environment = env.texture; scene.add(sk);
    scene.add(new T.HemisphereLight(pal.hemi, pal.hemiG, th.hemi));
    const sun = new T.DirectionalLight(pal.sun, th.sun || 2.15); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 150 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(sun, sun.target);

    // 地形：靠近路時貼合路面，遠處起伏
    const nearest = (x, z) => { let b = 1e9, bi = 0; for (let i = 0; i < track.N; i += 2) { const q = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (q < b) { b = q; bi = i; } } return { dist: Math.sqrt(b), p: S[bi] }; };
    const hill = (x, z) => Math.sin(x * .031 + 1) * Math.cos(z * .027) * 5 + Math.sin(x * .067 + z * .05) * 2.4;
        const heightAt = (x, z) => {
      const n = nearest(x, z), t = T.MathUtils.smoothstep(n.dist, 15, 62), rad = Math.hypot(x, z);
      let far = hill(x, z) * th.amp + th.base; if (th.far) far = th.far(far, n.dist, rad);
      return { h: (n.p.y - 1.3) * (1 - t) + far * t, dist: n.dist };
    };
    const tg = new T.PlaneGeometry(760, 760, 150, 150); tg.rotateX(-Math.PI / 2);
    { const P = tg.attributes.position, col = [], a = C(pal.ground), b = C(pal.ground2), c = new T.Color();
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), o = heightAt(x, z); P.setY(i, o.h);
        c.copy(a).lerp(b, T.MathUtils.clamp(.5 + Math.sin(x * .09) * Math.cos(z * .11) * .45 + (R() - .5) * .25, 0, 1)); col.push(c.r, c.g, c.b); }
      tg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); tg.computeVertexNormals(); }
    const gt = groundTex(th.ground); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(76, 76); const clock = { value: 0 }; upd.push(t => { clock.value = t; });
    const gm = new T.MeshLambertMaterial({ vertexColors: true, map: gt });
    gm.onBeforeCompile = o => { // 飄過地面的雲影（海底則是水波光紋）
      o.uniforms.tt = clock; o.uniforms.md = { value: th.mode || 0 }; o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 gw;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngw = position.xz;');
      o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 gw; uniform float tt, md;').replace('#include <map_fragment>', `#include <map_fragment>
        vec2 cp = gw*.021 + vec2(tt*.05, tt*.03); float cs = sin(cp.x+sin(cp.y*1.7))*sin(cp.y*1.3+sin(cp.x*1.2)); if (md < 1.5) diffuseColor.rgb *= 1. - smoothstep(.25,.65,cs)*.2;
        if (md > 2.5) { vec2 p = gw*.32; for (int i=0;i<3;i++) p += sin(p.yx*1.5+tt*(.6+float(i)*.25))*.55; diffuseColor.rgb *= .92 + pow(abs(sin(p.x)*sin(p.y)), 5.)*1.5; }`); };
    const ground = new T.Mesh(tg, gm); ground.receiveShadow = true; scene.add(ground);

    // 道路
    const roadTex = roadSurface(pal, th.road);
    roadTex.wrapT = T.RepeatWrapping;
    const rep = Math.round(track.L / 14);
    const road = ribbon(track, -8, 8, 0, 0, new T.MeshStandardMaterial({ map: roadTex, roughness: th.gloss || th.road === 'wet' ? .28 : .6, envMapIntensity: th.gloss || th.road === 'wet' ? .65 : .3 }), rep); scene.add(road);
    const curbTex = canvasTex(8, 64, g => { g.fillStyle = pal.curbA; g.fillRect(0, 0, 8, 32); g.fillStyle = pal.curbB; g.fillRect(0, 32, 8, 32); }); curbTex.wrapT = T.RepeatWrapping;
    const shTex = gt.clone(); shTex.repeat.set(1, Math.round(track.L / 10)); shTex.needsUpdate = true;
    const curbM = new T.MeshStandardMaterial({ map: curbTex, roughness: .5 }), shM = new T.MeshLambertMaterial({ color: pal.shoulder, map: shTex }), cr = Math.round(track.L / 5);
    for (const [a, b, ya, yb] of [[-9.1, -8.5, .12, .3], [-8.5, -8, .3, .02], [8, 8.5, .02, .3], [8.5, 9.1, .3, .12]]) scene.add(ribbon(track, a, b, ya, yb, curbM, cr));
    scene.add(ribbon(track, -17, -9, -2.6, .1, shM, 1), ribbon(track, 9, 17, .1, -2.6, shM, 1));

    if (pal.water) {
      const lava = !!th.lava, y = th.waterY;
      const m = new T.ShaderMaterial({ transparent: !lava, uniforms: { t: { value: 0 }, c: { value: C(pal.water) }, f: { value: C(pal.fog) }, l: { value: lava ? 1 : 0 } },
        vertexShader: 'varying vec3 w; varying float z; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; vec4 q = viewMatrix*p; z = -q.z; gl_Position = projectionMatrix*q; }',
        fragmentShader: `varying vec3 w; varying float z; uniform float t, l; uniform vec3 c, f;
          void main(){ vec2 p = w.xz*.16; float a = 0.; for (int i=0;i<3;i++){ p += sin(p.yx*1.4 + t*(.5+float(i)*.2))*.6; a += sin(p.x*1.7+p.y)*.33; }
            float s = smoothstep(.55,.75,abs(a)); vec3 k = l > .5 ? mix(c, vec3(1.7,1.1,.25), s) : mix(c, vec3(1.25), s*.6);
            k = mix(k, f, smoothstep(90.,330.,z)); gl_FragColor = vec4(k, l > .5 ? 1. : .86);
            #include <colorspace_fragment>
          }` });
      const w = new T.Mesh(new T.PlaneGeometry(1200, 1200), m); w.rotation.x = -Math.PI / 2; w.position.y = y; scene.add(w); upd.push(t => { m.uniforms.t.value = t; });
    }

    // 裝飾
    const mat = new T.MeshLambertMaterial({ vertexColors: true }), mx = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), spots = [], tint = new T.Color();
    // 頂端搖得比根部多，每棵節奏不同
    const swayMat = kind => { const amt = SWAY[kind]; if (!amt) return mat; const m = new T.MeshLambertMaterial({ vertexColors: true });
      m.onBeforeCompile = o => { o.uniforms.tt = clock; o.uniforms.sw = { value: amt }; o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nuniform float tt, sw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x*.13 + instanceMatrix[3].z*.09; transformed.xz += vec2(sin(tt*1.7+ph), cos(tt*1.3+ph))*sw*max(position.y,0.);'); }; return m; };
    for (const [kind, count, lo, hi, size] of th.decor) {
      const pr = PROPS[kind], g = merge(typeof pr === 'function' ? pr() : pr), sectors = [...Array(10)].map(() => []); let n = 0;
      for (let tries = 0; tries < count * 14 && n < count; tries++) {
        const i = Math.floor(R() * track.N), p = S[i], side = R() < .5 ? -1 : 1, off = lo + (hi - lo) * R() * R(), d = off * side, x = p.x - p.tz * d, z = p.z + p.tx * d, o = heightAt(x, z);
        if (o.dist < lo - .6 || o.h < -3.6 && pal.water) continue;
        const big = size * (.75 + R() * .55), foot = ['grass', 'reed'].includes(kind) ? .5 : ['flowers', 'bush', 'shell', 'star', 'fern', 'gumdrop', 'anemone', 'dryBush', 'alienPlant', 'crate'].includes(kind) ? 1.4 : ['house', 'mesa'].includes(kind) ? 6.5 * size : ['stall', 'longneck', 'ribs', 'dome'].includes(kind) ? 4 * size : 3 * size;
        if (spots.some(s => Math.hypot(s[0] - x, s[1] - z) < (s[2] + foot) * .75)) continue;
        spots.push([x, z, foot]);
        // 路肩斜坡範圍內貼著路肩
        let y = o.h; if (o.dist < 17) y = Math.max(y, nearest(x, z).p.y + .1 - (o.dist - 9) / 8 * 2.7);
        const face = ['fence'].includes(kind) ? Math.atan2(p.tx, p.tz) + Math.PI / 2 : ['mill', 'snowman', 'igloo', 'stall', 'house', 'longneck', 'dome', 'clam', 'tent', 'donut', 'lolly', 'fanCoral'].includes(kind) ? Math.atan2(p.x - x, p.z - z) : R() * 6.28;
        mx.compose(new T.Vector3(x, y - .12, z), q.setFromAxisAngle(up, face), new T.Vector3(big, big * (.9 + R() * .25), big));
        sectors[Math.floor(i / track.N * 10)].push([mx.clone(), .88 + R() * .2]); n++;
      }
      // 分區擺放，看不到的區塊不繪製
      for (const list of sectors) if (list.length) { const im = new T.InstancedMesh(g, swayMat(kind), list.length); list.forEach(([m, c], j) => { im.setMatrixAt(j, m); im.setColorAt(j, tint.setScalar(c)); }); im.computeBoundingSphere(); im.castShadow = !['grass', 'reed', 'dryBush', 'gumdrop', 'anemone', 'flowers'].includes(kind); scene.add(im); }
    }
    // 遠景地標
    if (def.id === 'volcano') {
      const v = new T.Mesh(merge([[G.cyl(16, 62, 74, 24), '#4a2f50', { p: [0, 30, 0], c2: '#a8606c' }], [G.cyl(15, 15, 2, 24), '#ffb52e', { p: [0, 67, 0] }], ...[0, 1.3, 2.4, 3.6, 5].map((a, i) => [G.box(4, 34 + i * 4, 3, 1.4), '#ff7a2e', { p: [Math.sin(a) * (25 + i), 48 - i * 2, Math.cos(a) * (25 + i)], r: [Math.cos(a) * -.56, 0, Math.sin(a) * .56], c2: '#ffd04a' }])]), new T.MeshLambertMaterial({ vertexColors: true, emissive: '#5a1f10' }));
      v.position.y = -6; v.scale.setScalar(.95); scene.add(v);
    }
    if (th.rainbow) { // 彩虹
      ['#ff6b6b', '#ffb04d', '#ffe45c', '#6fdc7a', '#5cb8ff', '#a583ff'].forEach((c, i) => { const m = new T.Mesh(new T.TorusGeometry(150 - i * 5, 2.7, 8, 60, Math.PI), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .42, fog: false, depthWrite: false })); m.position.set(60, -12, -330); scene.add(m); });
    }
    const cl = th.cloud === undefined ? ['#dcecff', '#ffffff', '#8fa6c8', .96] : th.cloud;
    if (cl) { // 雲
      const g = merge([[0, 0, 0, 5], [5, -.6, 0, 3.8], [-5, -.8, .5, 3.6], [2, 2.2, -.5, 3.6], [-2.5, 1.6, .5, 3.3]].map(a => [G.ball(14, 10), cl[0], { p: [a[0], a[1], a[2]], s: [a[3], a[3] * .72, a[3]], c2: cl[1] }]));
      const im = new T.InstancedMesh(g, new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: cl[2], transparent: true, opacity: cl[3] }), 26);
      for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 170 + R() * 260, s = 1.6 + R() * 2.6; mx.compose(new T.Vector3(Math.sin(a) * r, 62 + R() * 70, Math.cos(a) * r), q.setFromAxisAngle(up, R() * 6), new T.Vector3(s * 1.3, s, s)); im.setMatrixAt(i, mx); }
      im.frustumCulled = false; const cg = new T.Group(); cg.add(im); scene.add(cg); upd.push(t => { cg.rotation.y = t * .004; });
    }
    if (th.balloons) for (let i = 0; i < 6; i++) { // 熱氣球
      const cs = [['#ff6478', '#ffffff'], ['#ffc23d', '#ff7a4f'], ['#5b7cfa', '#a5e6ff'], ['#4fc18b', '#fff3b0']][i % 4];
      const b = new T.Mesh(merge([...[...Array(10)].map((_, j) => [new T.SphereGeometry(1, 3, 14, j * .6283, .6283), cs[j % 2], { s: [5, 5.8, 5] }]), [G.cone(2.6, 3.4, 12), cs[0], { p: [0, -5.4, 0], r: [Math.PI, 0, 0] }], [G.box(1.8, 1.4, 1.8, .3), '#a86a42', { p: [0, -8.6, 0] }]]), mat);
      const a = i / 6 * 6.28 + .4, r = 60 + (i % 3) * 55; scene.add(b); upd.push(t => b.position.set(Math.sin(a) * r, 40 + (i % 3) * 12 + Math.sin(t * .5 + i) * 2.5, Math.cos(a) * r));
    }

    const place = (o, s, d = 0, y = 0) => { const p = track.pos(s, d); o.position.set(p.x, p.y + y, p.z); o.rotation.y = Math.atan2(p.tx, p.tz); scene.add(o); return o; };
    // 起點拱門
    const banner = canvasTex(1024, 192, (g, w, h) => {
      g.fillStyle = '#2a2140'; g.fillRect(0, 0, w, h); for (let x = 0; x < 32; x++) for (let y = 0; y < 6; y++) if ((x + y) % 2 && (x < 5 || x > 26)) { g.fillStyle = '#fff'; g.fillRect(x * 32, y * 32, 32, 32); }
      g.fillStyle = '#ffd23f'; g.font = '900 118px "Noto Sans TC","Noto Sans CJK TC","PingFang TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('怪獸衝衝', w / 2, h / 2 + 6);
    });
    const gate = new T.Group();
    gate.add(solid([-1, 1].flatMap(x => [[G.cyl(.7, .85, 9, 16), '#ff5a5f', { p: [x * 10.4, 4.2, 0], c2: '#ff8f7a' }], ...[1.6, 4, 6.4].map(y => [G.cyl(.82, .85, .9, 16), '#ffffff', { p: [x * 10.4, y, 0] }]), [G.ball(16, 12), '#ffd23f', { p: [x * 10.4, 9.4, 0], s: 1.15, c2: '#fff0a0' }]])));
    const bf = new T.Mesh(new T.BoxGeometry(20, 3, .7), [0, 0, 0, 0, 1, 1].map(i => i ? new T.MeshLambertMaterial({ map: banner, emissive: '#333333' }) : new T.MeshLambertMaterial({ color: '#2a2140' }))); bf.position.y = 7.6; bf.castShadow = true; gate.add(bf);
    place(gate, 0);
    const line = new T.Mesh(new T.PlaneGeometry(16, 3.2), new T.MeshLambertMaterial({ map: canvasTex(160, 32, g => { for (let x = 0; x < 20; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#2a2140'; g.fillRect(x * 8, y * 8, 8, 8); } }), polygonOffset: true, polygonOffsetFactor: -3 }));
    line.rotation.x = -Math.PI / 2; line.receiveShadow = true; const lg = new T.Group(); lg.add(line); place(lg, 0, 0, .06);
    // 彩球拱門沿路分布
    for (const f of [.25, .5, .75]) {
      const cs = ['#ff5d6c', '#ffc23d', '#4fc18b', '#35a8f0', '#a56bff'], a = new T.Mesh(merge([...Array(21)].map((_, i) => { const t = i / 20 * Math.PI; return [G.ball(12, 9), cs[i % 5], { p: [Math.cos(t) * 10.6, Math.sin(t) * 9.5, 0], s: .92 }]; })), MODELS.M.toy); a.castShadow = true; place(a, track.L * f);
    }
    // 岔路分隔島
    const arrowTex = canvasTex(256, 128, g => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#2a2140'; for (const [x, s] of [[70, -1], [186, 1]]) { g.beginPath(); g.moveTo(x + s * 42, 64); g.lineTo(x - s * 12, 18); g.lineTo(x - s * 12, 46); g.lineTo(x - s * 40, 46); g.lineTo(x - s * 40, 82); g.lineTo(x - s * 12, 82); g.lineTo(x - s * 12, 110); g.closePath(); g.fill(); } });
    const signs = [];
    for (const f of track.forks) {
      const n = 13, base = th.island;
      for (let i = 0; i <= n; i++) place(new T.Mesh(merge([[G.ball(14, 10), base[0], { p: [0, .35, 0], s: [1.35, 1.15, 2.6], c2: base[1] }], ...(i % 2 ? [[G.ball(8, 6), pal.curbB, { p: [.2, 1.5, .4], s: .3 }], [G.ball(8, 6), '#ffffff', { p: [-.4, 1.35, -.8], s: .24 }]] : [])]), mat), f.a + (f.b - f.a) * i / n);
      const sg = new T.Group(), b = new T.Mesh(new T.BoxGeometry(3.6, 1.8, .25), new T.MeshLambertMaterial({ map: arrowTex, emissive: '#554411' })); b.position.y = 2.9; b.rotation.y = Math.PI; b.castShadow = true;
      sg.add(b, solid([[G.cyl(.13, .13, 2.4, 8), '#ffffff', { p: [0, 1.2, 0] }]])); place(sg, f.a - 1.5); signs.push([sg, f.a - 1.5]);
    }
    // 加速板
    const padTex = canvasTex(128, 128, g => { const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#ff9a1f'); l.addColorStop(1, '#ffdf3f'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 17; g.lineJoin = 'round'; for (const y of [30, 94]) { g.beginPath(); g.moveTo(22, y + 20); g.lineTo(64, y - 18); g.lineTo(106, y + 20); g.stroke(); } }); padTex.wrapT = T.RepeatWrapping;
    const padM = new T.MeshBasicMaterial({ map: padTex, polygonOffset: true, polygonOffsetFactor: -4 }); upd.push(t => { padTex.offset.y = -t * 1.6 % 1; });
    const starG = merge([[G.star(.85, .42, .24), '#ffb81f', { c2: '#fff07a' }]]), starM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .25, emissive: '#b56a00', emissiveIntensity: 1.1 });
    const coneP = { meadow: [[G.cone(.85, 1.7, 16), '#ff7a2f', { p: [0, .95, 0] }], [G.cyl(.46, .6, .36, 16), '#ffffff', { p: [0, .95, 0] }], [G.box(2, .2, 2, .08), '#e85a1c', { p: [0, .1, 0] }]] };
    coneP.beach = [[G.ball(18, 14), '#ff5d6c', { p: [0, .95, 0], s: .95 }], [G.ball(18, 14), '#ffffff', { p: [0, .95, 0], s: [.5, .99, .99] }], [G.ball(12, 8), '#35a8f0', { p: [0, .95, 0], s: [1, .45, .9] }]];
    coneP.volcano = [[G.rock(1, 1), '#3a2747', { p: [0, .8, 0], c2: '#8d5a76' }], [G.box(.2, 1, .2, .05), '#ff9b2e', { p: [.2, 1, -.8], r: [.3, 0, .5] }], [G.box(.2, .8, .2, .05), '#ff9b2e', { p: [-.4, .9, -.75], r: [.3, 0, -.4] }]];
    coneP.snow = [[G.ball(16, 12), '#cfe6ff', { p: [0, .9, 0], s: 1, c2: '#ffffff' }], [G.ball(12, 8), '#e4f1ff', { p: [.8, .4, .2], s: .45, c2: '#ffffff' }]];
    const views = track.items.map(it => {
      if (it.type === 'pad') { const m = new T.Mesh(new T.PlaneGeometry(3.8, 4.6), padM); m.rotation.x = -Math.PI / 2 ; m.rotation.z = Math.PI; const g = new T.Group(); g.add(m); place(g, it.s, it.d, .08); g.rotation.order = 'YXZ'; g.rotation.x = -Math.atan(track.at(it.s).slope); return g; }
      if (it.type === 'star') { const m = new T.Mesh(starG, starM); m.castShadow = true; return place(m, it.s, it.d, 1.35); }
      return place(solid(coneP[def.id] || OBST[def.id]()), it.s, it.d);
    });
    // 路邊反光柱，夜間賽道會發光
    { const n = Math.floor(track.L / 9), g = merge([[G.cyl(.13, .16, .8, 8), '#f4f4fa', { p: [0, .4, 0] }], [G.cyl(.15, .15, .2, 8), pal.curbB, { p: [0, .62, 0] }], [G.ball(10, 8), th.stud, { p: [0, .92, 0], s: .2, e: th.glow ? 3 : 1.25 }]]), im = new T.InstancedMesh(g, mat, n * 2);
      for (let i = 0; i < n; i++) for (const k of [0, 1]) { const p = track.pos(i * 9 + 4, k ? 9.5 : -9.5); mx.compose(new T.Vector3(p.x, p.y, p.z), q.identity(), new T.Vector3(1, 1, 1)); im.setMatrixAt(i * 2 + k, mx); }
      im.frustumCulled = false; scene.add(im); }
    if (th.lanterns) { // 橫跨道路的燈籠串
      const g = merge([...[...Array(9)].flatMap((_, i) => { const x = (i - 4) * 2.5, y = 6.6 + (x / 10) ** 2 * 1.9; return [[G.ball(12, 9), i % 2 ? '#ff4a3c' : '#ffb52e', { p: [x, y, 0], s: [.62, .55, .62], c2: i % 2 ? '#ff9a5c' : '#fff0a8', e: 2.8 }], [G.cyl(.24, .24, .12, 8), '#7a3a20', { p: [x, y + .55, 0] }], [G.cyl(.05, .02, .5, 5), '#ffd23f', { p: [x, y - .75, 0], e: 1.6 }], [G.box(2.55, .05, .05, .01), '#d8c8a0', { p: [x, y + .65, 0], r: [0, 0, x * .038] }]]; }), ...[-1, 1].map(s => [G.cyl(.16, .22, 9.4, 8), '#8a3a34', { p: [s * 11, 4.4, 0] }])]);
      for (let s = 40; s < track.L - 20; s += 46) place(new T.Mesh(g, mat), s);
    }
    if (th.planets) for (const [x, y, z, r, a, b, rg] of [[-230, 150, -260, 46, '#ff8a5c', '#ffd98a', '#ffe9c4'], [260, 190, -120, 26, '#3fb8e8', '#c4fff0', 0], [120, 120, 300, 34, '#c25cf0', '#ffc0ea', '#b8a0ff'], [-280, 90, 170, 18, '#5fd38a', '#f0ffc4', 0]]) {
      const pr = [...Array(5)].map((_, i) => [G.tor(Math.sqrt(1 - ((i - 2) * .32) ** 2) * .985, .035, 6.3, 40), i % 2 ? a : b, { p: [0, (i - 2) * .32, 0], r: [1.571, 0, 0], s: [1, 1, 2.6] }]); const p = new T.Mesh(merge([[G.ball(36, 24), a, { c2: b }], ...pr, ...(rg ? [[G.tor(1.65, .16, 6.3, 60), rg, { r: [1.571, 0, 0], s: [1, 1, .12] }], [G.tor(2, .09, 6.3, 60), b, { r: [1.571, 0, 0], s: [1, 1, .15] }]] : [])]), new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#2a2050' }));
      p.position.set(x, y, z); p.scale.setScalar(r); p.rotation.z = .35; scene.add(p); upd.push(t => { p.rotation.y = t * .03; });
    }
    if (th.fauna) { // 沿著賽道飛舞或游動
      const [kind, count, high] = th.fauna, im = new T.InstancedMesh(merge(FAUNA[kind]()), mat, count), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(), far = kind === 'butterfly' || kind === 'fish' ? 12 : 26, slow = kind === 'skyLantern' ? .12 : 1;
      const a = [...Array(count)].map((_, i) => ({ s: R() * track.L, d: (R() < .5 ? -1 : 1) * (9.5 + R() * far), h: high * (.55 + R() * .8), f: R() * 6.28, r: 2 + R() * 4, w: (.35 + R() * .5) * slow, z: .85 + R() * .7 })), base = a.map(o => track.pos(o.s, o.d));
      for (let i = 0; i < count; i++) im.setColorAt(i, tint.setHSL(R(), kind === 'butterfly' || kind === 'macaron' || kind === 'fish' ? .55 : 0, kind === 'skyLantern' ? .95 : .85));
      im.frustumCulled = false; scene.add(im); upd.push(t => { a.forEach((o, i) => { const b = base[i], g = t * o.w + o.f; v.set(b.x + Math.cos(g) * o.r, b.y + o.h + Math.sin(g * 2.3) * .8, b.z + Math.sin(g) * o.r); const flap = kind === 'butterfly' ? 13 : kind === 'bird' || kind === 'ptero' || kind === 'macaron' ? 5 : 0; q.setFromEuler(e.set(0, -g + (kind === 'fish' ? Math.sin(t * 9 + i) * .22 : 0), kind === 'saucer' ? Math.sin(t * 2 + i) * .15 : 0)); mx.compose(v, q, sc.set(o.z * (flap && kind !== 'macaron' ? .6 + .4 * Math.sin(t * flap + o.f) : 1), o.z, o.z)); im.setMatrixAt(i, mx); }); im.instanceMatrix.needsUpdate = true; });
    }
    // 天氣粒子（在鏡頭附近循環）
    const W = th.weather, wp = [], wr = [];
    for (let i = 0; i < W[3]; i++) { wp.push(R() * 60, R() * 34, R() * 60); wr.push(R()); }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wg.setAttribute('r', new T.Float32BufferAttribute(wr, 1));
    const wm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new T.Vector3() }, c: { value: C(W[0]) }, size: { value: W[1] }, v: { value: W[2] }, px: { value: 800 } },
      vertexShader: 'attribute float r; uniform float t, size, v, px; uniform vec3 cam; void main(){ vec3 b = vec3(60.,34.,60.); vec3 p = position + vec3(sin(t+r*20.)*1.5 + t*1.2, -t*v*(.7+r*.6), cos(t*.8+r*30.)); p = mod(p - cam + b*.5, b) - b*.5 + cam; vec4 q = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = size*(.6+r)*px/max(1.,-q.z); }',
      fragmentShader: 'uniform vec3 c; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(c, smoothstep(.5,.3,d)*.85);\n#include <colorspace_fragment>\n}' });
    const wpts = new T.Points(wg, wm); wpts.frustumCulled = false; scene.add(wpts);

    return { scene, sun, views, env, place, update(t, cam, focus, race, px) {
      sk.position.copy(cam.position); sk.material.uniforms.t.value = t; upd.forEach(f => f(t)); wm.uniforms.t.value = t; wm.uniforms.cam.value.copy(cam.position); wm.uniforms.px.value = px;
      sun.position.set(focus.x + 38, focus.y + 66, focus.z + 24); sun.target.position.copy(focus);
      for (const [o, s] of signs) o.visible = !race || track.delta(s, race.player.prog) > 1; // 經過後隱藏，不擋鏡頭
      if (race) race.items.forEach((it, i) => { const v = views[i]; if (it.type === 'pad') return; const on = it.off <= race.time; v.visible = on; if (it.type === 'star' && on) v.rotation.y = t * 2.6 + i * .3; });
    } };
  }
  root.WORLD = { build, sky, canvasTex };
})(window);
