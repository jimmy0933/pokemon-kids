// 造型工具與 8 隻原創怪獸、賽車。全部用程式產生，沒有外部素材。
(function (root) {
  'use strict';
  const T = THREE, C = c => new T.Color(c);
  const G = {
    ball: (w = 22, h = 16) => new T.SphereGeometry(1, w, h),
    cyl: (a = 1, b = 1, h = 1, n = 18) => new T.CylinderGeometry(a, b, h, n),
    cone: (r = 1, h = 1, n = 18) => new T.ConeGeometry(r, h, n),
    tor: (r = 1, t = .2, arc = Math.PI * 2, n = 24) => new T.TorusGeometry(r, t, 8, n, arc),
    drop: () => new T.LatheGeometry([[0, 0], [.35, .04], [.62, .16], [.74, .32], [.66, .5], [.44, .68], [.2, .85], [0, 1]].map(p => new T.Vector2(...p)), 16), // 水滴／火苗
    rock: (r = 1, d = 0) => new T.IcosahedronGeometry(r, d),
    box: (w, h, d, r = .12) => { // 圓角方塊
      r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
      const x = w / 2 - r, y = h / 2 - r, s = new T.Shape(), q = r * .999, e = .001;
      s.moveTo(-x, -y - e); s.lineTo(x, -y - e); s.lineTo(x + e, -y); s.lineTo(x + e, y); s.lineTo(x, y + e); s.lineTo(-x, y + e); s.lineTo(-x - e, y); s.lineTo(-x - e, -y); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: q, bevelSegments: 4, curveSegments: 1 });
      g.translate(0, 0, -(d - 2 * r) / 2); return g;
    },
    flat: (pts, depth, bevel = .05) => { // 平面圖形加厚
      const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
      const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
      g.translate(0, 0, -depth / 2); return g;
    },
    star: (R, r, depth, n = 5) => G.flat([...Array(n * 2)].map((_, i) => { const a = i * Math.PI / n, q = i % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q]; }), depth, .08)
  };
  // 零件 [幾何, 顏色, {p,r,s}]；合併成一個有頂點色的幾何，減少繪製次數
  function merge(parts) {
    const pos = [], nor = [], col = [], m = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    for (const [geo, color, o = {}] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo, c = C(color), c2 = o.c2 ? C(o.c2) : c;
      const s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s || [1, 1, 1];
      m.compose(new T.Vector3(...(o.p || [0, 0, 0])), q.setFromEuler(e.set(...(o.r || [0, 0, 0]))), new T.Vector3(...s)); nm.getNormalMatrix(m);
      const P = g.attributes.position, N = g.attributes.normal; g.computeBoundingBox();
      const y0 = g.boundingBox.min.y, yh = g.boundingBox.max.y - y0 || 1;
      for (let i = 0; i < P.count; i++) {
        const t = (P.getY(i) - y0) / yh;
        v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        col.push(c.r + (c2.r - c.r) * t, c.g + (c2.g - c.g) * t, c.b + (c2.b - c.b) * t);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return g;
  }

  // 光滑玩具質感＋邊緣光
  function toy(o = {}) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: 0, envMapIntensity: .55, ...o });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      'float rimL = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += diffuseColor.rgb * rimL * .55;\n#include <opaque_fragment>'); };
    return m;
  }
  const M = { toy: toy(), shiny: toy({ metalness: .8, roughness: .2, envMapIntensity: 1.1 }),
    outline: new T.MeshBasicMaterial({ color: 0x2a2140, side: T.BackSide, fog: true }) };
  M.outline.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .035;').replace('#include <common>', '#include <common>'); };
  // MeshBasicMaterial 沒有 normal 屬性時仍可讀取
  function solid(parts, { mat = M.toy, line = true, shadow = true } = {}) {
    const g = merge(parts), o = new T.Mesh(g, mat); o.castShadow = shadow;
    if (line) o.add(new T.Mesh(g, M.outline));
    return o;
  }

  const INK = '#2a2140';
  // 臉：眼睛間距 w、高度 y、z 深度
  function face(y, z, w = .3, s = 1, cheek = '#ff8d8d', mouth = true) {
    const f = [];
    for (const x of [-w, w]) {
      f.push([G.ball(14, 10), INK, { p: [x, y, z], s: [.13 * s, .18 * s, .07 * s] }], [G.ball(8, 6), '#ffffff', { p: [x + .04 * s, y + .07 * s, z + .055 * s], s: .05 * s }], [G.ball(8, 6), '#ffffff', { p: [x - .04 * s, y - .06 * s, z + .055 * s], s: .025 * s }]);
      f.push([G.ball(10, 8), cheek, { p: [x * 1.75, y - .2 * s, z - .07 * s], s: [.12 * s, .075 * s, .05 * s] }]);
    }
    if (mouth) f.push([G.tor(.11 * s, .03 * s, Math.PI, 10), INK, { p: [0, y - .15 * s, z + .02 * s], r: [0, 0, Math.PI] }]);
    return f;
  }
  const arms = (c, x = .72, y = .55) => [[G.ball(12, 10), c, { p: [-x, y, .48], s: [.18, .17, .34], r: [.2, .3, 0] }], [G.ball(12, 10), c, { p: [x, y, .48], s: [.18, .17, .34], r: [.2, -.3, 0] }]];

  // 每隻回傳 { parts 本體, extra(group) 會動的零件 }；身高約 1.9，朝 +z
  const BODY = {
    ember: () => ({ parts: [ // 炭塊＋岩漿裂紋＋燭火髮
      [G.rock(.86, 2), '#4b2f43', { p: [0, .8, 0], s: [1, .9, .92], c2: '#8a4149' }], [G.ball(), '#ffb067', { p: [0, .84, .32], s: [.62, .52, .57] }],
      ...[[-.5, 1, -.55, .5], [.42, .6, -.72, -.4], [.05, 1.15, -.62, .1], [-.2, .5, -.78, 1.1]].map(a => [G.box(.13, .42, .1, .04), '#ff7a2e', { p: [a[0], a[1], a[2]], r: [.25, 0, a[3]] }]),
      ...face(1, .84, .26, 1.1, '#ff6f5e'), ...arms('#6b3a48')],
      anim: [[[[G.drop(), '#ff3d24', { p: [0, -.1, 0], s: [.52, 1.25, .46], c2: '#ffb52e' }], [G.drop(), '#ff5a2b', { p: [-.36, -.12, .02], s: [.32, .8, .32], r: [0, 0, .5], c2: '#ffc43a' }], [G.drop(), '#ff5a2b', { p: [.36, -.12, .02], s: [.32, .8, .32], r: [0, 0, -.5], c2: '#ffc43a' }], [G.drop(), '#ffd84a', { p: [0, -.05, .2], s: [.3, .72, .32], c2: '#fff6b8' }], [G.drop(), '#ffd84a', { p: [0, -.05, -.2], s: [.3, .72, .32], c2: '#fff6b8' }]], [0, 1.45, 0], 'flame']] }),
    bubble: () => ({ parts: [ // 果凍帽
      [G.ball(), '#f4fbff', { p: [0, .62, 0], s: [.66, .66, .62], c2: '#b5ecfb' }], ...face(.74, .56, .25, 1, '#ff9ec4'), ...arms('#bfeefa', .62, .5)],
      anim: [[[[new T.SphereGeometry(1, 26, 14, 0, 6.3, 0, 1.75), '#1b93d6', { p: [0, 0, 0], s: [1, .86, 1], c2: '#7fe9f7' }],
        ...[...Array(9)].map((_, i) => [G.ball(10, 8), '#d6f9ff', { p: [Math.sin(i / 9 * 6.283) * .93, -.15, Math.cos(i / 9 * 6.283) * .93], s: .2 }]),
        ...[[0, .8, .1, .2], [.55, .5, .4, .16], [-.55, .45, .42, .13], [.45, .5, -.58, .2], [-.42, .55, -.52, .15], [0, .3, -.94, .16]].map(a => [G.ball(10, 8), '#ff9ec9', { p: [a[0], a[1], a[2]], s: [a[3], a[3], a[3]] }])], [0, 1.36, -.06], 'jelly']] }),
    pod: () => ({ parts: [ // 豆莢外套裡的三顆豆
      [G.ball(), '#3f9a3c', { p: [0, 1, -.16], s: [.78, 1.12, .6], c2: '#7ed04b' }], [G.ball(), '#b7ec6d', { p: [0, .95, .2], s: [.6, .62, .55] }],
      [G.ball(14, 10), '#c9f586', { p: [0, 1.62, .12], s: .34 }], [G.ball(14, 10), '#a6de5b', { p: [0, .35, .2], s: .38 }],
      ...face(1, .72, .24, .95), ...arms('#58b045', .72, .7),
      [G.box(.09, 1.7, .1, .04), '#d9ff8c', { p: [0, 1, -.74], r: [0, 0, 0] }]],
      anim: [[[[G.cyl(.05, .07, .4, 8), '#3f8a34', { p: [0, .15, 0] }], [G.ball(12, 8), '#ffd6ee', { p: [0, .42, 0], s: [.12, .12, .12] }], ...[...Array(5)].map((_, i) => [G.ball(10, 8), '#ffffff', { p: [Math.sin(i * 1.257) * .24, .42, Math.cos(i * 1.257) * .24], s: [.16, .07, .16], c2: '#ffb8dc' }])], [0, 2.02, -.1], 'sway']] }),
    storm: () => ({ parts: [ // 毛茸茸雷雲
      ...[[0, .8, 0, .72], [-.55, .62, .05, .46], [.55, .62, .05, .46], [-.35, 1.2, -.05, .48], [.38, 1.16, -.05, .5], [0, 1.38, -.1, .46], [0, .75, -.5, .5], [-.4, .95, -.45, .38], [.42, .9, -.45, .38]].map(a => [G.ball(16, 12), '#4a3bb0', { p: [a[0], a[1], a[2]], s: a[3], c2: '#a79bff' }]),
      ...face(.88, .7, .26, 1, '#ff9fd0'), ...arms('#6a5be0')],
      anim: [-1, 1].map(x => [[[G.flat([[0, 0], [.24, .4], [.08, .4], [.26, .95], [-.2, .32], [0, .32], [-.16, 0]], .12, .04), '#ffb800', { c2: '#fff06a' }]], [x * .42, 1.5, -.05], 'ear', x]) }),
    pop: () => ({ parts: [ // 咬了一口的冰棒
      [G.box(1.2, 1.55, .72, .34), '#54bdf0', { p: [0, 1.02, 0], c2: '#e6fbff' }], [G.ball(16, 12), '#ff9fc4', { p: [.58, 1.75, 0], s: [.33, .33, .42] }], [G.ball(12, 10), '#ff9fc4', { p: [.3, 1.86, 0], s: [.22, .2, .4] }],
      [G.box(.3, .5, .18, .08), '#e9b97b', { p: [0, .12, 0] }], ...[-.28, .28].map(x => [G.box(.13, .95, .1, .05), '#c9f3ff', { p: [x, 1.05, -.36] }]),
      ...face(1.05, .38, .26, 1, '#ff8fb8'), ...arms('#86d6f5', .7, .75),
      ...[[-.6, .5, .2], [.6, .62, -.2], [-.3, .28, -.3]].map(a => [G.ball(10, 8), '#a6e8ff', { p: a, s: [.1, .2, .1] }])], anim: [] }),
    boulder: () => ({ parts: [
      [G.rock(.8, 1), '#8a705c', { p: [0, .7, 0], s: [1.08, .86, .95], c2: '#d2b89c' }], [G.rock(.55, 1), '#a88c74', { p: [0, 1.38, -.05], s: [1.1, .72, .95], c2: '#dcc5aa' }],
      [G.box(.42, .13, .16, .06), '#6fb84a', { p: [-.28, 1.12, .7], r: [.1, 0, -.18] }], [G.box(.42, .13, .16, .06), '#6fb84a', { p: [.28, 1.12, .7], r: [.1, 0, .18] }],
      ...face(.84, .74, .27, .95, '#e59a84'), ...arms('#9c806a', .86, .55), ...[[-.5, .9, -.55], [.4, .55, -.72], [.1, 1.3, -.5]].map(a => [G.ball(10, 8), '#7cc653', { p: a, s: [.26, .12, .2] }])],
      anim: [[[[G.cyl(.13, .17, .36, 10), '#fff3dc', { p: [0, .12, 0] }], [new T.SphereGeometry(1, 20, 10, 0, 6.3, 0, 1.6), '#e23b4c', { p: [0, .25, 0], s: [.44, .36, .44], c2: '#ff6b62' }], ...[[0, .6, 0], [.28, .42, .16], [-.25, .45, .18], [.1, .42, -.3], [-.26, .4, -.2]].map(a => [G.ball(8, 6), '#ffffff', { p: a, s: .075 }])], [.1, 1.68, -.05], 'sway']] }),
    whirl: () => ({ parts: [
      [G.ball(), '#ffcf8f', { p: [0, .82, 0], s: [.78, .8, .74], c2: '#fff4dd' }], [G.ball(), '#ffffff', { p: [0, .65, .2], s: [.56, .52, .58] }],
      ...face(1, .66, .28, .95, '#ffab8f', false), [G.cone(.13, .26, 10), '#ff8a3c', { p: [0, .84, .82], r: [1.57, 0, 0] }],
      ...[-1, 1].map(x => [G.ball(14, 10), '#29b9ab', { p: [x * .74, .72, .1], s: [.16, .4, .5], r: [.5, 0, x * .3], c2: '#8ff0dc' }]),
      ...[-.25, 0, .25].map((x, i) => [G.ball(10, 8), ['#29b9ab', '#ff8a3c', '#29b9ab'][i], { p: [x, .75, -.82], s: [.12, .15, .4], r: [.5, 0, 0] }])],
      anim: [[[[G.cyl(.05, .05, .5, 8), '#c98f4e', { p: [0, -.1, .1] }]], [0, 1.72, 0], 'none'], [[...['#ff5d6c', '#ffd23f', '#35c4e8', '#76cf4a'].map((c, i) => [G.flat([[0, 0], [.1, .62], [.5, .46], [.36, .1]], .06, .03), c, { r: [0, 0, i * Math.PI / 2] }]), [G.ball(10, 8), '#ffffff', { s: .11 }]], [0, 1.98, -.06], 'spin']] }),
    moon: () => { // 彎月身體＋睡帽
      const arc = []; for (let i = 0; i <= 18; i++) { const a = -.5 + i / 18 * 4.15; arc.push([Math.cos(a + .9) * .86, Math.sin(a + .9) * .86]); }
      for (let i = 14; i >= 0; i--) { const a = -.35 + i / 14 * 3.85; arc.push([Math.cos(a + .9) * .56 + .26, Math.sin(a + .9) * .56 + .1]); }
      return { parts: [
        [G.ball(), '#f5b52e', { p: [0, .78, 0], s: [.78, .8, .6], c2: '#fff0a0' }], [G.flat(arc, .34, .1), '#ffd95e', { p: [-.06, .86, -.42], s: 1.05, c2: '#fff6bd' }],
        ...face(.82, .56, .26, 1, '#ff9d7a'), ...arms('#ffd766', .74, .5)],
        anim: [[[[G.cone(.56, .95, 18), '#5a46c9', { p: [0, .38, 0], c2: '#9a86ff' }], [G.tor(.5, .13), '#ffffff', { p: [0, -.04, 0], r: [1.57, 0, 0] }], [G.star(.26, .12, .1), '#ffe14d', { p: [.12, .94, 0] }], ...[[.26, .3, .32], [-.3, .2, .3], [.2, .25, -.36], [-.2, .4, -.26]].map(a => [G.ball(8, 6), '#ffe98a', { p: a, s: .07 }])], [0, 1.5, -.05], 'sway']] };
    }
  };
  function monster(id) {
    const b = BODY[id](), g = new T.Group(); g.add(solid(b.parts)); g.userData.anim = [];
    for (const [parts, p, kind, sign] of b.anim) { const o = solid(parts); o.position.set(...p); o.userData = { kind, sign }; g.add(o); g.userData.anim.push(o); }
    return g;
  }
  function animate(g, t, k = 1) {
    for (const o of g.userData.anim) {
      const kind = o.userData.kind;
      if (kind === 'flame') { o.scale.set(1 + Math.sin(t * 17) * .07, 1 + Math.sin(t * 13) * .13 * k, 1); o.rotation.x = -.25 * k; }
      else if (kind === 'jelly') { const s = Math.sin(t * 6) * .05; o.scale.set(1 + s, 1 - s * 1.4, 1 + s); }
      else if (kind === 'sway') { o.rotation.z = Math.sin(t * 4) * .16; o.rotation.x = -.18 * k; }
      else if (kind === 'ear') { o.rotation.z = -o.userData.sign * (.35 + Math.sin(t * 9) * .12); }
      else if (kind === 'cape') o.rotation.x = .28 + k * .45 + Math.sin(t * 11) * .09 * (.4 + k);
      else if (kind === 'wing') o.rotation.y = o.userData.sign * (.35 + Math.sin(t * (5 + k * 5)) * .32);
      else if (kind === 'halo') { o.position.y = .3 + Math.sin(t * 2.2) * .12; o.scale.setScalar(1.1 + Math.sin(t * 4) * .05); }
      else if (kind === 'spin') o.rotation.z = t * (3 + k * 8);
    }
  }

  // 賽車，朝 +z；車輪另外轉動
  function kart(paint, wheel, metal) {
    const g = new T.Group(), c = C(paint), hsl = {}; c.getHSL(hsl);
    const dk = '#' + new T.Color().setHSL(hsl.h, hsl.s, hsl.l * .62).getHexString(), lt = '#' + new T.Color().setHSL(hsl.h, Math.min(1, hsl.s), Math.min(.82, hsl.l * 1.1 + .04)).getHexString(), P = paint;
    g.add(solid([
      [G.box(1.5, .42, 2.7, .2), dk, { p: [0, .48, 0], c2: P }], [G.box(1.16, .4, 1.3, .2), P, { p: [0, .62, 1.18], r: [.16, 0, 0], c2: lt }],
      [G.box(.3, .1, 1.5, .05), '#ffffff', { p: [0, .84, 1.1], r: [.16, 0, 0] }], [G.box(2.1, .2, .5, .1), dk, { p: [0, .4, 1.85], c2: P }],
      ...[-1, 1].flatMap(x => [[G.box(.42, .48, 1.5, .2), P, { p: [x * .88, .62, -.1], c2: lt }], [G.ball(12, 8), '#fff7c9', { p: [x * .42, .72, 1.78], s: [.17, .15, .1] }],
        [G.cyl(.15, .19, .55, 12), '#cfd6e6', { p: [x * .42, .62, -1.5], r: [1.5, 0, 0] }], [G.cyl(.1, .1, .57, 10), '#ff9b3d', { p: [x * .42, .62, -1.52], r: [1.5, 0, 0] }], [G.box(.12, .62, .2, .05), dk, { p: [x * .6, 1.05, -1.3], r: [-.2, 0, 0] }], [G.box(.28, .16, .08, .03), '#ff3f55', { p: [x * .78, .62, -1.35] }]]),
      [G.box(1.9, .13, .55, .06), P, { p: [0, 1.38, -1.42], r: [.14, 0, 0], c2: lt }], [G.box(.12, .36, .62, .05), '#ffffff', { p: [-.95, 1.4, -1.42] }], [G.box(.12, .36, .62, .05), '#ffffff', { p: [.95, 1.4, -1.42] }],
      [G.box(1.1, .75, .24, .12), INK, { p: [0, .95, -.78], r: [-.15, 0, 0], c2: '#5d5480' }], [G.tor(.25, .05), INK, { p: [0, .93, .84], r: [-1, 0, 0] }]
    ], { mat: metal ? M.shiny : M.toy }));
    const wg = merge([[G.cyl(.46, .46, .42, 20), wheel.tire, { r: [0, 0, 1.571] }], [G.tor(.36, .12, 6.3, 20), wheel.tire, { p: [.17, 0, 0], r: [0, 1.571, 0] }], [G.tor(.36, .12, 6.3, 20), wheel.tire, { p: [-.17, 0, 0], r: [0, 1.571, 0] }],
      [G.cyl(.27, .27, .5, 16), wheel.hub, { r: [0, 0, 1.571] }], ...(wheel.id === 'plain' ? [[G.box(.56, .12, .44, .03), '#b9c2d8']] : [-1, 1].map(x => [G.star(.27, wheel.id === 'flower' ? .2 : .11, .04, wheel.id === 'candy' ? 8 : 5), wheel.id === 'flower' ? '#ffffff' : wheel.id === 'candy' ? '#ff5d6c' : '#ffffff', { p: [x * .27, 0, 0], r: [0, 1.571, 0] }]))]);
    g.userData.wheels = [[-.98, 1.12, 1], [.98, 1.12, 1], [-1, -.98, 1.12], [1, -.98, 1.12]].map(([x, z, s]) => {
      const piv = new T.Group(), w = new T.Mesh(wg, M.toy); w.castShadow = true; w.add(new T.Mesh(wg, M.outline)); piv.add(w); piv.position.set(x, .46 * s, z); piv.scale.setScalar(s); g.add(piv); return { piv, w, front: z > 0 };
    });
    return g;
  }
  // 成長外觀：2 級披風，3 級再加光翼與光環
  const glow = {};
  function grow(b, m, level) {
    if (level > 1) {
      const cape = solid([[G.flat([[-.3, 0], [.3, 0], [.62, -.95], [.32, -.82], [0, -1.02], [-.32, -.82], [-.62, -.95]], .05, .03), m.dark, { c2: m.color }]]);
      cape.position.set(0, 1.12, -.86); cape.userData = { kind: 'cape' }; b.add(cape); b.userData.anim.push(cape);
      b.add(solid([[G.tor(.6, .09), '#ffd23f', { p: [0, .32, 0], r: [1.57, 0, 0], s: [1.15, 1.15, 1] }], [G.star(.2, .1, .08), '#fff0a0', { p: [0, .32, .76] }]], { mat: M.shiny }));
    }
    if (level > 2) {
      const mat = glow[m.id] || (glow[m.id] = new T.MeshBasicMaterial({ color: C(m.color).lerp(C('#ffffff'), .06).multiplyScalar(1.35), transparent: true, opacity: .78, side: T.DoubleSide, depthWrite: false }));
      for (const s of [-1, 1]) {
        const w = new T.Mesh(G.flat([[0, 0], [s * .5, .75], [s * 1.35, 1.15], [s * 1.15, .68], [s * 1.5, .5], [s * 1.05, .22], [s * 1.2, -.1], [s * .5, -.18]], .03, 0), mat);
        w.position.set(s * .5, 1, -.72); w.userData = { kind: 'wing', sign: s }; b.add(w); b.userData.anim.push(w);
      }
      const h = new T.Mesh(G.tor(.95, .035, 6.3, 40), mat); h.rotation.x = 1.57; h.position.y = .25; h.userData = { kind: 'halo' }; b.add(h); b.userData.anim.push(h);
    }
  }
  function racer(m, paint, wheel, level = 1) {
    const g = new T.Group(), k = kart(paint && paint.color || m.kart, wheel || DATA.WHEELS[0], paint && paint.metal), b = monster(m.id); grow(b, m, level);
    b.position.set(0, .62, -.12); b.scale.setScalar(1.08); g.add(k, b); g.userData = { kart: k, body: b }; return g;
  }
  root.MODELS = { G, merge, solid, monster, animate, racer, kart, M, INK, C };
})(window);
