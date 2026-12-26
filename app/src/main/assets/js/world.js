// 場景：天空、地形、道路、裝飾、天氣
(function (root) {
  'use strict';
  const T = THREE, { G, merge, solid, C } = MODELS;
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
  // [裝飾, 數量, 最近距離, 最遠, 縮放]
  const DECOR = {
    meadow: [['mill', 7, 26, 46, 1.6], ['tree', 150, 15, 80, 1.3], ['pinkTree', 75, 14, 60, 1.15], ['tree2', 45, 15, 70, 1.2], ['bush', 190, 11.8, 40, 1], ['flowers', 330, 11, 30, 1.25], ['grass', 900, 10, 30, 1.15], ['fence', 60, 10.6, 11, .9]],
    beach: [['castle', 9, 19, 30, 1.2], ['palm', 150, 13, 50, 1.45], ['umbrella', 70, 13, 30, 1.2], ['shell', 110, 11, 26, .9], ['star', 90, 11, 26, .9], ['rockSand', 70, 13, 45, 1.2], ['bush', 90, 12, 34, .9], ['reed', 420, 10.5, 28, 1]],
    volcano: [['spike', 120, 16, 70, 1.6], ['deadTree', 80, 14, 45, 1.35], ['lavaRock', 100, 12.5, 45, 1.1], ['crystal', 140, 11.5, 38, 1.15]],
    snow: [['igloo', 9, 19, 34, 1.2], ['pine', 180, 14, 75, 1.35], ['pine2', 110, 14, 70, 1.25], ['snowman', 34, 12.5, 26, 1], ['iceRock', 100, 12.5, 42, 1.2]]
  };

  function sky(pal, id) {
    const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C(pal.skyTop) }, b: { value: C(pal.skyLow) }, t: { value: 0 }, au: { value: id === 'snow' ? 1 : 0 } },
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 a, b; uniform float t, au;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23)))*43758.5); }
        void main(){ vec3 n = normalize(v); float y = clamp(n.y, 0., 1.); vec3 c = mix(b, a, pow(smoothstep(0., .62, y), .75)); float sd = max(dot(n, normalize(vec3(38.,46.,24.))), 0.);
          if (au < .5) c += vec3(1.,.86,.6)*(pow(sd, 900.)*5. + pow(sd, 40.)*.32 + pow(sd, 7.)*.13);
          if (au > .5) { float x = atan(n.x, n.z);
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
    scene.fog = new T.Fog(pal.fog, 85, 330); scene.background = C(pal.fog);
    const sk = sky(pal, def.id);
    // 用天空產生反射，車漆與路面會映出環境
    const es = new T.Scene(), floor = new T.Mesh(new T.CircleGeometry(600, 24), new T.MeshBasicMaterial({ color: pal.ground2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -12; es.add(sk, floor);
    const pg = new T.PMREMGenerator(renderer), env = pg.fromScene(es, .02, 1, 1000); pg.dispose(); floor.geometry.dispose(); scene.environment = env.texture; scene.add(sk);
    scene.add(new T.HemisphereLight(pal.hemi, pal.hemiG, def.id === 'volcano' ? 1.75 : 1.5));
    const sun = new T.DirectionalLight(pal.sun, 2.15); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 150 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(sun, sun.target);

    // 地形：靠近路時貼合路面，遠處起伏
    const nearest = (x, z) => { let b = 1e9, bi = 0; for (let i = 0; i < track.N; i += 2) { const q = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (q < b) { b = q; bi = i; } } return { dist: Math.sqrt(b), p: S[bi] }; };
    const hill = (x, z) => Math.sin(x * .031 + 1) * Math.cos(z * .027) * 5 + Math.sin(x * .067 + z * .05) * 2.4;
    const amp = { meadow: 1.1, beach: .5, volcano: 1.7, snow: 1.9 }[def.id];
    const heightAt = (x, z) => {
      const n = nearest(x, z), t = T.MathUtils.smoothstep(n.dist, 15, 62), rad = Math.hypot(x, z);
      let far = hill(x, z) * amp + (def.id === 'meadow' ? 3 : def.id === 'beach' ? 1 : 4);
      if (def.id === 'beach') far -= T.MathUtils.smoothstep(n.dist, 20, 75) * 16;
      if (def.id === 'volcano') far -= T.MathUtils.smoothstep(n.dist, 18, 45) * (1 - T.MathUtils.smoothstep(n.dist, 45, 80)) * 12;
      if (def.id === 'snow') far += T.MathUtils.smoothstep(rad, 210, 330) * 40 - (1 - T.MathUtils.smoothstep(rad, 20, 60)) * 14;
      return { h: (n.p.y - 1.3) * (1 - t) + far * t, dist: n.dist };
    };
    const tg = new T.PlaneGeometry(760, 760, 150, 150); tg.rotateX(-Math.PI / 2);
    { const P = tg.attributes.position, col = [], a = C(pal.ground), b = C(pal.ground2), c = new T.Color();
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), o = heightAt(x, z); P.setY(i, o.h);
        c.copy(a).lerp(b, T.MathUtils.clamp(.5 + Math.sin(x * .09) * Math.cos(z * .11) * .45 + (R() - .5) * .25, 0, 1)); col.push(c.r, c.g, c.b); }
      tg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); tg.computeVertexNormals(); }
    const ground = new T.Mesh(tg, new T.MeshLambertMaterial({ vertexColors: true })); ground.receiveShadow = true; scene.add(ground);

    // 道路
    const roadTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = pal.road; g.fillRect(0, 0, w, h); const r = TRACK.rng(4);
      for (let i = 0; i < 1500; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.06)'; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
      const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(0,0,0,.22)'); s.addColorStop(.14, 'rgba(0,0,0,0)'); s.addColorStop(.86, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(9, 0, 6, h); g.fillRect(w - 15, 0, 6, h); g.beginPath(); g.roundRect(w / 2 - 4, 30, 8, 120, 4); g.fill();
    });
    roadTex.wrapT = T.RepeatWrapping;
    const rep = Math.round(track.L / 14);
    const road = ribbon(track, -8, 8, 0, 0, new T.MeshStandardMaterial({ map: roadTex, roughness: def.id === 'snow' ? .3 : .62, envMapIntensity: def.id === 'snow' ? .6 : .3 }), rep); scene.add(road);
    const curbTex = canvasTex(8, 64, g => { g.fillStyle = pal.curbA; g.fillRect(0, 0, 8, 32); g.fillStyle = pal.curbB; g.fillRect(0, 32, 8, 32); }); curbTex.wrapT = T.RepeatWrapping;
    const curbM = new T.MeshStandardMaterial({ map: curbTex, roughness: .5 }), shM = new T.MeshLambertMaterial({ color: pal.shoulder }), cr = Math.round(track.L / 5);
    for (const [a, b, ya, yb] of [[-9.1, -8.5, .12, .3], [-8.5, -8, .3, .02], [8, 8.5, .02, .3], [8.5, 9.1, .3, .12]]) scene.add(ribbon(track, a, b, ya, yb, curbM, cr));
    scene.add(ribbon(track, -17, -9, -2.6, .1, shM, 1), ribbon(track, 9, 17, .1, -2.6, shM, 1));

    if (pal.water) {
      const lava = def.id === 'volcano', y = { beach: -4.5, volcano: -4.2, snow: -5 }[def.id];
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
    for (const [kind, count, lo, hi, size] of DECOR[def.id]) {
      const g = merge(PROPS[kind]), sectors = [...Array(10)].map(() => []); let n = 0;
      for (let tries = 0; tries < count * 14 && n < count; tries++) {
        const i = Math.floor(R() * track.N), p = S[i], side = R() < .5 ? -1 : 1, off = lo + (hi - lo) * R() * R(), d = off * side, x = p.x - p.tz * d, z = p.z + p.tx * d, o = heightAt(x, z);
        if (o.dist < lo - .6 || o.h < -3.6 && pal.water) continue;
        const big = size * (.75 + R() * .55), foot = ['grass', 'reed'].includes(kind) ? .5 : ['flowers', 'bush', 'shell', 'star'].includes(kind) ? 1.4 : 3 * size;
        if (spots.some(s => Math.hypot(s[0] - x, s[1] - z) < (s[2] + foot) * .75)) continue;
        spots.push([x, z, foot]);
        // 路肩斜坡範圍內貼著路肩
        let y = o.h; if (o.dist < 17) y = Math.max(y, nearest(x, z).p.y + .1 - (o.dist - 9) / 8 * 2.7);
        const face = ['fence'].includes(kind) ? Math.atan2(p.tx, p.tz) + Math.PI / 2 : ['mill', 'snowman', 'igloo'].includes(kind) ? Math.atan2(p.x - x, p.z - z) : R() * 6.28;
        mx.compose(new T.Vector3(x, y - .12, z), q.setFromAxisAngle(up, face), new T.Vector3(big, big * (.9 + R() * .25), big));
        sectors[Math.floor(i / track.N * 10)].push([mx.clone(), .88 + R() * .2]); n++;
      }
      // 分區擺放，看不到的區塊不繪製
      for (const list of sectors) if (list.length) { const im = new T.InstancedMesh(g, mat, list.length); list.forEach(([m, c], j) => { im.setMatrixAt(j, m); im.setColorAt(j, tint.setScalar(c)); }); im.computeBoundingSphere(); im.castShadow = !['grass', 'reed'].includes(kind); scene.add(im); }
    }
    // 遠景地標
    if (def.id === 'volcano') {
      const v = new T.Mesh(merge([[G.cyl(16, 62, 74, 24), '#4a2f50', { p: [0, 30, 0], c2: '#a8606c' }], [G.cyl(15, 15, 2, 24), '#ffb52e', { p: [0, 67, 0] }], ...[0, 1.3, 2.4, 3.6, 5].map((a, i) => [G.box(4, 34 + i * 4, 3, 1.4), '#ff7a2e', { p: [Math.sin(a) * (25 + i), 48 - i * 2, Math.cos(a) * (25 + i)], r: [Math.cos(a) * -.56, 0, Math.sin(a) * .56], c2: '#ffd04a' }])]), new T.MeshLambertMaterial({ vertexColors: true, emissive: '#5a1f10' }));
      v.position.y = -6; v.scale.setScalar(.95); scene.add(v);
    }
    if (def.id === 'meadow' || def.id === 'beach') { // 彩虹
      ['#ff6b6b', '#ffb04d', '#ffe45c', '#6fdc7a', '#5cb8ff', '#a583ff'].forEach((c, i) => { const m = new T.Mesh(new T.TorusGeometry(150 - i * 5, 2.7, 8, 60, Math.PI), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .42, fog: false, depthWrite: false })); m.position.set(60, -12, -330); scene.add(m); });
    }
    { // 雲
      const g = merge([[0, 0, 0, 5], [5, -.6, 0, 3.8], [-5, -.8, .5, 3.6], [2, 2.2, -.5, 3.6], [-2.5, 1.6, .5, 3.3]].map(a => [G.ball(14, 10), def.id === 'volcano' ? '#8a4a6c' : '#dcecff', { p: [a[0], a[1], a[2]], s: [a[3], a[3] * .72, a[3]], c2: def.id === 'volcano' ? '#ffa77a' : '#ffffff' }]));
      const im = new T.InstancedMesh(g, new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: def.id === 'volcano' ? '#40203a' : '#8fa6c8', transparent: true, opacity: def.id === 'snow' ? .35 : .96 }), 26);
      for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 170 + R() * 260, s = 1.6 + R() * 2.6; mx.compose(new T.Vector3(Math.sin(a) * r, 62 + R() * 70, Math.cos(a) * r), q.setFromAxisAngle(up, R() * 6), new T.Vector3(s * 1.3, s, s)); im.setMatrixAt(i, mx); }
      im.frustumCulled = false; const cg = new T.Group(); cg.add(im); scene.add(cg); upd.push(t => { cg.rotation.y = t * .004; });
    }
    if (def.id !== 'volcano') for (let i = 0; i < 6; i++) { // 熱氣球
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
    for (const f of track.forks) {
      const n = 13, base = { meadow: ['#3fa648', '#9be468'], beach: ['#e8bd72', '#ffe9b5'], volcano: ['#3a2747', '#8d5a76'], snow: ['#bcd9f6', '#ffffff'] }[def.id];
      for (let i = 0; i <= n; i++) place(new T.Mesh(merge([[G.ball(14, 10), base[0], { p: [0, .35, 0], s: [1.35, 1.15, 2.6], c2: base[1] }], ...(i % 2 ? [[G.ball(8, 6), pal.curbB, { p: [.2, 1.5, .4], s: .3 }], [G.ball(8, 6), '#ffffff', { p: [-.4, 1.35, -.8], s: .24 }]] : [])]), mat), f.a + (f.b - f.a) * i / n);
      const sg = new T.Group(), b = new T.Mesh(new T.BoxGeometry(3.6, 1.8, .25), new T.MeshLambertMaterial({ map: arrowTex, emissive: '#554411' })); b.position.y = 2.9; b.rotation.y = Math.PI; b.castShadow = true;
      sg.add(b, solid([[G.cyl(.13, .13, 2.4, 8), '#ffffff', { p: [0, 1.2, 0] }]])); place(sg, f.a - 1.5);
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
      return place(solid(coneP[def.id]), it.s, it.d);
    });
    // 天氣粒子（在鏡頭附近循環）
    const W = { meadow: ['#ffd0e6', .5, 1.4, 130], beach: ['#ffffff', .22, -.5, 70], volcano: ['#ffb347', .3, -2.2, 190], snow: ['#ffffff', .4, 4.5, 420] }[def.id], wp = [], wr = [];
    for (let i = 0; i < W[3]; i++) { wp.push(R() * 60, R() * 34, R() * 60); wr.push(R()); }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wg.setAttribute('r', new T.Float32BufferAttribute(wr, 1));
    const wm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new T.Vector3() }, c: { value: C(W[0]) }, size: { value: W[1] }, v: { value: W[2] }, px: { value: 800 } },
      vertexShader: 'attribute float r; uniform float t, size, v, px; uniform vec3 cam; void main(){ vec3 b = vec3(60.,34.,60.); vec3 p = position + vec3(sin(t+r*20.)*1.5 + t*1.2, -t*v*(.7+r*.6), cos(t*.8+r*30.)); p = mod(p - cam + b*.5, b) - b*.5 + cam; vec4 q = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = size*(.6+r)*px/max(1.,-q.z); }',
      fragmentShader: 'uniform vec3 c; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(c, smoothstep(.5,.3,d)*.85);\n#include <colorspace_fragment>\n}' });
    const wpts = new T.Points(wg, wm); wpts.frustumCulled = false; scene.add(wpts);

    return { scene, sun, views, env, place, update(t, cam, focus, race, px) {
      sk.position.copy(cam.position); sk.material.uniforms.t.value = t; upd.forEach(f => f(t)); wm.uniforms.t.value = t; wm.uniforms.cam.value.copy(cam.position); wm.uniforms.px.value = px;
      sun.position.set(focus.x + 38, focus.y + 66, focus.z + 24); sun.target.position.copy(focus);
      if (race) race.items.forEach((it, i) => { const v = views[i]; if (it.type === 'pad') return; const on = it.off <= race.time; v.visible = on; if (it.type === 'star' && on) v.rotation.y = t * 2.6 + i * .3; });
    } };
  }
  root.WORLD = { build, sky, canvasTex };
})(window);
