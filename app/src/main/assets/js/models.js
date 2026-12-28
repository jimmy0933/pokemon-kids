// 造型工具與 8 隻原創怪獸、賽車。全部用程式產生，沒有外部素材。
(function (root) {
  'use strict';
  const T = THREE, C = c => new T.Color(c);
  const G = {
    ball: (w = 28, h = 20) => new T.SphereGeometry(1, w, h),
    cyl: (a = 1, b = 1, h = 1, n = 18) => new T.CylinderGeometry(a, b, h, n),
    cone: (r = 1, h = 1, n = 18) => new T.ConeGeometry(r, h, n),
    tor: (r = 1, t = .2, arc = Math.PI * 2, n = 24) => new T.TorusGeometry(r, t, t < .05 ? 5 : 8, r < .15 ? Math.min(n, 12) : n, arc),
    drop: () => new T.LatheGeometry([[0, 0], [.35, .04], [.62, .16], [.74, .32], [.66, .5], [.44, .68], [.2, .85], [0, 1]].map(p => new T.Vector2(...p)), 16), // 水滴／火苗
    rock: (r = 1, d = 0) => new T.IcosahedronGeometry(r, d),
    box: (w, h, d, r = .12) => { // 圓角方塊
      r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
      const x = w / 2 - r, y = h / 2 - r, s = new T.Shape(), q = r * .999, e = .001;
      s.moveTo(-x, -y - e); s.lineTo(x, -y - e); s.lineTo(x + e, -y); s.lineTo(x + e, y); s.lineTo(x, y + e); s.lineTo(-x, y + e); s.lineTo(-x - e, y); s.lineTo(-x - e, -y); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: q, bevelSegments: r < .07 ? 1 : 3, curveSegments: 1 });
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
      const g = geo.index ? geo.toNonIndexed() : geo, c = C(color).multiplyScalar(o.e || 1), c2 = o.c2 ? C(o.c2).multiplyScalar(o.e || 1) : c; // e：發光倍率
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
  // 描邊與陰影只用較大的零件，省下一半以上的繪製量
  const big = parts => parts.filter(([geo, , o = {}]) => { geo.computeBoundingSphere(); const k = typeof o.s === 'number' ? o.s : o.s ? Math.max(...o.s) : 1; return geo.boundingSphere.radius * k > .24; });
  function solid(parts, { mat = M.toy, line = true, shadow = true, hull } = {}) {
    const o = new T.Mesh(merge(parts), mat), b = hull || big(parts); o.receiveShadow = false;
    if (line && b.length) { const h = new T.Mesh(merge(b), M.outline); h.castShadow = shadow; o.add(h); } else o.castShadow = shadow;
    return o;
  }

  const INK = '#2a2140';
  // 臉：眼睛間距 w、高度 y、z 深度
  function face(y, z, w = .3, s = 1, cheek = '#ff8d8d', o = {}) {
    const f = [], iris = o.iris || '#8a5a3a';
    for (const x of [-w, w]) {
      const k = Math.sign(x);
      f.push([G.ball(18, 14), '#ffffff', { p: [x, y, z - .012], s: [.158 * s, .208 * s, .07 * s] }], [G.ball(18, 14), INK, { p: [x, y, z + .004], s: [.132 * s, .182 * s, .07 * s] }],
        [G.ball(14, 10), iris, { p: [x, y - .055 * s, z + .028 * s], s: [.092 * s, .098 * s, .052 * s], c2: INK }],
        [G.ball(10, 8), '#ffffff', { p: [x + .042 * s, y + .078 * s, z + .062 * s], s: [.05 * s, .058 * s, .03 * s], e: 1.2 }], [G.ball(8, 6), '#ffffff', { p: [x - .045 * s, y - .075 * s, z + .068 * s], s: .024 * s }], [G.ball(8, 6), '#ffffff', { p: [x + .05 * s, y - .04 * s, z + .068 * s], s: .014 * s }]);
      f.push([G.ball(12, 8), cheek, { p: [x * 1.75, y - .2 * s, z - .07 * s], s: [.13 * s, .08 * s, .05 * s] }], ...[-1, 1].map(q => [G.ball(6, 4), '#ffffff', { p: [x * 1.75 + q * .035 * s, y - .18 * s, z - .02 * s], s: .014 * s }]));
      if (o.brow !== false) f.push([G.box(.17 * s, .035 * s, .05, .015), o.brow || INK, { p: [x * 1.02, y + .27 * s, z - .02], r: [-.2, 0, -k * .16] }]);
    }
    // 張嘴笑：嘴巴、舌頭、小牙
    if (o.mouth !== false) f.push([G.ball(16, 10), '#7a2036', { p: [0, y - .17 * s, z + .012 * s], s: [.115 * s, .085 * s, .045 * s] }], [G.ball(12, 8), '#ff7f92', { p: [0, y - .205 * s, z + .034 * s], s: [.075 * s, .042 * s, .035 * s] }], [G.box(.13 * s, .035 * s, .03, .01), '#ffffff', { p: [0, y - .11 * s, z + .045 * s] }]);
    return f;
  }
  // 小手加手指，握著方向盤
  const arms = (c, x = .72, y = .55, tip) => [-1, 1].flatMap(s => [[G.ball(16, 12), c, { p: [s * x, y, .44], s: [.17, .17, .34], r: [.2, -s * .3, 0] }], [G.ball(14, 10), c, { p: [s * x * .8, y - .02, .74], s: [.15, .14, .14] }], ...[-1, 0, 1].map(i => [G.ball(8, 6), tip || c, { p: [s * x * .8 + i * .085, y + .01 - Math.abs(i) * .02, .87], s: [.052, .062, .065] }])]);

  // 每隻回傳 { parts 本體, extra(group) 會動的零件 }；身高約 1.9，朝 +z
  const FRILL = (() => { const p = []; for (let i = 0; i <= 44; i++) { const a = -.55 + i / 44 * (Math.PI + 1.1), q = 1 + Math.abs(Math.sin(i / 44 * Math.PI * 5.5)) * .13; p.push([Math.cos(a) * 1.08 * q, Math.sin(a) * .98 * q]); } return p; })();
  const BODY = {
    dino: () => ({ parts: [ // 角角龍：大頭盾、三支角的小恐龍
      [G.ball(32, 24), '#1f8f96', { p: [0, .6, -.06], s: [.66, .62, .58], c2: '#4fd0c2' }], [G.ball(24, 18), '#fff0c9', { p: [0, .5, .14], s: [.48, .5, .45] }], ...[.28, .44, .6].map(y => [G.box(.5, .025, .04, .01), '#e8c98e', { p: [0, y, .585 - Math.abs(y - .48) * .2] }]),
      [G.ball(32, 24), '#2aa9a6', { p: [0, 1.22, .1], s: [.76, .66, .64], c2: '#6fe3cf' }], [G.ball(24, 18), '#9af0dc', { p: [0, 1.02, .56], s: [.48, .3, .3] }], [G.ball(18, 12), '#ffb648', { p: [0, 1.1, .8], s: [.17, .11, .1], c2: '#ffe08a' }],
      ...[-1, 1].map(s => [G.ball(8, 6), '#1c7480', { p: [s * .2, 1.13, .8], s: [.03, .04, .025] }]),
      [G.flat(FRILL, .12, .06), '#f0652f', { p: [0, 1.4, -.28], r: [-.2, 0, 0], c2: '#ffb347' }], [G.flat(FRILL.map(([x, y]) => [x * .72, y * .72]), .2, .03), '#ffd98a', { p: [0, 1.42, -.28], r: [-.2, 0, 0] }],
      ...[...Array(7)].flatMap((_, i) => { const a = .1 + i / 6 * 2.94; return [[G.cone(.1, .26, 12), '#fff6dc', { p: [Math.cos(a) * 1.17, 1.4 + Math.sin(a) * 1.05, -.28 - Math.sin(a) * .21], r: [-.2, 0, a - 1.571] }]]; }),
      ...[[-.42, 1.72, .15], [.42, 1.72, .15], [0, 2, .17], [-.2, 1.45, .1], [.24, 1.48, .1]].map(([x, y, r]) => [G.ball(12, 8), '#e4553a', { p: [x, y, -.42 - (y - 1.4) * .2], s: [r, r * 1.1, .06] }]), ...[[-.52, 1.85, .11], [.52, 1.85, .11], [0, 2.03, .13]].map(([x, y, r]) => [G.ball(12, 8), '#ff7b45', { p: [x, y, -.17 - (y - 1.4) * .2], s: [r, r * 1.1, .05] }]),
      ...[-1, 1].flatMap(s => [[G.cone(.13, .62, 16), '#ffe9b8', { p: [s * .36, 1.92, .36], r: [.42, 0, -s * .22], c2: '#ffffff' }], ...[0, 1].map(i => [G.tor(.115 - i * .03, .018, 6.3, 14), '#d9b46a', { p: [s * (.33 + i * .035), 1.76 + i * .14, .29 + i * .06], r: [1.99, s * .22, 0] }])]), [G.cone(.1, .32, 14), '#ffe9b8', { p: [0, 1.36, .82], r: [.55, 0, 0], c2: '#ffffff' }],
      ...face(1.28, .68, .32, 1.02, '#ff8f86', { iris: '#f08a1f', brow: '#1c7480', mouth: false }), [G.ball(14, 8), '#8a2740', { p: [0, .93, .83], s: [.15, .075, .05] }], [G.ball(10, 6), '#ff8a9a', { p: [0, .905, .855], s: [.09, .035, .04] }], ...[-.1, .1].map(x => [G.cone(.03, .07, 8), '#ffffff', { p: [x, .965, .87], r: [Math.PI, 0, 0] }]),
      ...arms('#35b8b0', .7, .6, '#fff0c9'), ...[[-.5, 1.62, .22], [.55, 1.55, .2], [.62, 1.38, .25], [-.62, 1.42, .22], [-.5, .75, -.4], [.48, .85, -.42], [.55, .5, -.3]].map((p, i) => [G.ball(10, 8), '#157c88', { p, s: [.07 + i % 3 * .02, .07 + i % 2 * .02, .06] }])],
      anim: [[[...[[0, 0, 0, .3], [0, .06, -.24, .25], [0, .18, -.45, .2], [0, .36, -.58, .16], [0, .55, -.62, .13]].map(a => [G.ball(16, 12), '#2aa9a6', { p: [a[0], a[1], a[2]], s: a[3], c2: '#6fe3cf' }]), ...[[.22, -.2], [.36, -.42], [.52, -.66]].map(([y, z]) => [G.cone(.09, .22, 4), '#ff8a3c', { p: [0, y + .06, z - .1], r: [-.9, 0, 0], c2: '#ffd766' }]), [G.ball(14, 10), '#ff8a3c', { p: [0, .72, -.6], s: [.2, .17, .17], c2: '#ffc766' }]], [0, .42, -.5], 'tail']] }),
    ember: () => ({ parts: [ // 炭塊＋岩漿裂紋＋燭火髮
      [G.rock(.86, 2), '#4b2f43', { p: [0, .8, 0], s: [1, .9, .92], c2: '#8a4149' }], [G.ball(), '#ffb067', { p: [0, .84, .32], s: [.62, .52, .57] }],
      ...[[-.5, 1, -.55, .5], [.42, .6, -.72, -.4], [.05, 1.15, -.62, .1], [-.2, .5, -.78, 1.1]].map(a => [G.box(.13, .42, .1, .04), '#ff7a2e', { p: [a[0], a[1], a[2]], r: [.25, 0, a[3]] }]),
      ...face(1, .84, .26, 1.1, '#ff6f5e', { iris: '#ff6a1f' }), ...arms('#6b3a48', .72, .55, '#ff9a4a'), ...[[-.72, .75, -.35, .3], [.74, .95, -.2, -.5], [.3, .35, -.74, .8], [-.62, .4, .35, -.6]].map(a => [G.box(.07, .3, .07, .03), '#ffc04a', { p: [a[0], a[1], a[2]], r: [0, 0, a[3]], e: 1.7 }]), ...[[-.6, 1.32, .1], [.62, 1.28, .05], [0, 1.45, -.5]].map(p => [G.rock(.16, 0), '#2f1f30', { p }])],
      anim: [[[[G.drop(), '#ff3d24', { p: [0, -.1, 0], s: [.52, 1.25, .46], c2: '#ffb52e' }], [G.drop(), '#ff5a2b', { p: [-.36, -.12, .02], s: [.32, .8, .32], r: [0, 0, .5], c2: '#ffc43a' }], [G.drop(), '#ff5a2b', { p: [.36, -.12, .02], s: [.32, .8, .32], r: [0, 0, -.5], c2: '#ffc43a' }], [G.drop(), '#ffd84a', { p: [0, -.05, .2], s: [.3, .72, .32], c2: '#fff6b8' }], [G.drop(), '#ffd84a', { p: [0, -.05, -.2], s: [.3, .72, .32], c2: '#fff6b8' }]], [0, 1.45, 0], 'flame']] }),
    bubble: () => ({ parts: [ // 果凍帽
      [G.ball(), '#f4fbff', { p: [0, .62, 0], s: [.66, .66, .62], c2: '#b5ecfb' }], ...face(.74, .56, .25, 1, '#ff9ec4', { iris: '#1c86c9', brow: false }), ...arms('#bfeefa', .62, .5, '#7fd4f2'), ...[-1, 1].map(s => [G.ball(12, 8), '#5fcdf0', { p: [s * .68, .75, -.12], s: [.07, .24, .2], r: [0, 0, -s * .5], c2: '#d8fbff' }]), ...[[.2, .3, .55], [-.3, .25, .5], [0, .5, -.62], [.3, .8, -.52], [-.32, .7, -.52]].map((p, i) => [G.ball(10, 8), '#ffffff', { p, s: .05 + i % 3 * .02 }])],
      anim: [[[[new T.SphereGeometry(1, 26, 14, 0, 6.3, 0, 1.75), '#1b93d6', { p: [0, 0, 0], s: [1, .86, 1], c2: '#7fe9f7' }],
        ...[...Array(9)].map((_, i) => [G.ball(10, 8), '#d6f9ff', { p: [Math.sin(i / 9 * 6.283) * .93, -.15, Math.cos(i / 9 * 6.283) * .93], s: .2 }]),
        ...[[0, .8, .1, .2], [.55, .5, .4, .16], [-.55, .45, .42, .13], [.45, .5, -.58, .2], [-.42, .55, -.52, .15], [0, .3, -.94, .16]].map(a => [G.ball(10, 8), '#ff9ec9', { p: [a[0], a[1], a[2]], s: [a[3], a[3], a[3]] }])], [0, 1.36, -.06], 'jelly']] }),
    pod: () => ({ parts: [ // 豆莢外套裡的三顆豆
      [G.ball(), '#3f9a3c', { p: [0, 1, -.16], s: [.78, 1.12, .6], c2: '#7ed04b' }], [G.ball(), '#b7ec6d', { p: [0, .95, .2], s: [.6, .62, .55] }],
      [G.ball(14, 10), '#c9f586', { p: [0, 1.62, .12], s: .34 }], [G.ball(14, 10), '#a6de5b', { p: [0, .35, .2], s: .38 }],
      ...face(1, .72, .24, .95, '#ff9d8d', { iris: '#3f8a34', brow: '#3f8a34' }), ...arms('#58b045', .72, .7, '#b7ec6d'), ...[-1, 1].flatMap(s => [[G.box(.05, 1.4, .07, .02), '#a9e65e', { p: [s * .34, 1, -.68], r: [0, 0, s * .12] }], [G.ball(14, 10), '#4ea83f', { p: [s * .82, 1.35, -.1], s: [.36, .08, .2], r: [0, 0, s * .6], c2: '#b9f07a' }]]), [G.ball(10, 8), '#ffffff', { p: [-.12, 1.75, .4], s: [.07, .05, .03] }],
      [G.box(.09, 1.7, .1, .04), '#d9ff8c', { p: [0, 1, -.74], r: [0, 0, 0] }]],
      anim: [[[[G.cyl(.05, .07, .4, 8), '#3f8a34', { p: [0, .15, 0] }], [G.ball(12, 8), '#ffd6ee', { p: [0, .42, 0], s: [.12, .12, .12] }], ...[...Array(5)].map((_, i) => [G.ball(10, 8), '#ffffff', { p: [Math.sin(i * 1.257) * .24, .42, Math.cos(i * 1.257) * .24], s: [.16, .07, .16], c2: '#ffb8dc' }])], [0, 2.02, -.1], 'sway']] }),
    storm: () => ({ parts: [ // 毛茸茸雷雲
      ...[[0, .8, 0, .72], [-.55, .62, .05, .46], [.55, .62, .05, .46], [-.35, 1.2, -.05, .48], [.38, 1.16, -.05, .5], [0, 1.38, -.1, .46], [0, .75, -.5, .5], [-.4, .95, -.45, .38], [.42, .9, -.45, .38]].map(a => [G.ball(16, 12), '#4a3bb0', { p: [a[0], a[1], a[2]], s: a[3], c2: '#a79bff' }]),
      ...face(.88, .7, .26, 1, '#ff9fd0', { iris: '#7a5cff' }), ...arms('#6a5be0', .72, .55, '#c6bcff'), ...[[-.4, .22, -.1], [.05, .16, -.35], [.42, .22, -.1], [.2, .15, .3], [-.18, .16, .32]].map(p => [G.drop(), '#5fc8ff', { p, s: [.11, .26, .11], c2: '#d5f4ff', e: 1.15 }]), [G.flat([[0, 0], [.17, .26], [.06, .26], [.2, .6], [-.14, .2], [0, .2], [-.12, 0]], .07, .02), '#ffd52e', { p: [0, .75, -1.02], e: 1.4 }], [G.tor(.2, .035, 4.6, 18), '#c6bcff', { p: [.45, 1.25, .37], r: [0, .4, 0] }]],
      anim: [-1, 1].map(x => [[[G.flat([[0, 0], [.24, .4], [.08, .4], [.26, .95], [-.2, .32], [0, .32], [-.16, 0]], .12, .04), '#ffb800', { c2: '#fff06a' }]], [x * .42, 1.5, -.05], 'ear', x]) }),
    pop: () => ({ parts: [ // 咬了一口的冰棒
      [G.box(1.2, 1.55, .72, .34), '#54bdf0', { p: [0, 1.02, 0], c2: '#e6fbff' }], [G.ball(16, 12), '#ff9fc4', { p: [.58, 1.75, 0], s: [.33, .33, .42] }], [G.ball(12, 10), '#ff9fc4', { p: [.3, 1.86, 0], s: [.22, .2, .4] }],
      [G.box(.3, .5, .18, .08), '#e9b97b', { p: [0, .12, 0] }], ...[-.28, .28].map(x => [G.box(.13, .95, .1, .05), '#c9f3ff', { p: [x, 1.05, -.36] }]),
      ...face(1.05, .38, .26, 1, '#ff8fb8', { iris: '#2f7fe0', brow: '#2f8fd0' }), ...arms('#86d6f5', .7, .75, '#d3f5ff'), ...[...Array(16)].map((_, i) => [G.box(.13, .045, .045, .015), ['#ff5d8f', '#ffd23f', '#6fdc7a', '#ffffff'][i % 4], { p: [((i * 7) % 11) / 11 - .45, .62 + i * .07, -.385], r: [0, 0, i * 1.3] }]), [G.box(.08, .9, .04, .02), '#ffffff', { p: [-.48, 1.15, .36] }], [G.ball(8, 6), '#ffffff', { p: [-.48, .6, .36], s: .05 }],
      ...[[-.6, .5, .2], [.6, .62, -.2], [-.3, .28, -.3]].map(a => [G.ball(10, 8), '#a6e8ff', { p: a, s: [.1, .2, .1] }])], anim: [] }),
    boulder: () => ({ parts: [
      [G.rock(.8, 1), '#8a705c', { p: [0, .7, 0], s: [1.08, .86, .95], c2: '#d2b89c' }], [G.rock(.55, 1), '#a88c74', { p: [0, 1.38, -.05], s: [1.1, .72, .95], c2: '#dcc5aa' }],
      [G.box(.42, .13, .16, .06), '#6fb84a', { p: [-.28, 1.12, .7], r: [.1, 0, -.18] }], [G.box(.42, .13, .16, .06), '#6fb84a', { p: [.28, 1.12, .7], r: [.1, 0, .18] }],
      ...face(.84, .74, .27, .95, '#e59a84', { brow: false, iris: '#5c8a3c' }), ...arms('#9c806a', .86, .55, '#d2b89c'), ...[[.62, 1.05, -.48, 1], [-.5, .42, -.68, .8]].map(a => [new T.OctahedronGeometry(1, 0), '#4fd6d0', { p: [a[0], a[1], a[2]], s: [.12 * a[3], .3 * a[3], .12 * a[3]], r: [-.5, 0, -a[0]], c2: '#d8fff8', e: 1.3 }]), ...[[-.45, 1.62, .15], [.62, 1.42, .15]].flatMap(p => [...Array(5)].map((_, i) => [G.ball(8, 6), '#ffffff', { p: [p[0] + Math.sin(i * 1.257) * .08, p[1], p[2] + Math.cos(i * 1.257) * .08], s: [.055, .035, .055] }]).concat([[G.ball(8, 6), '#ffc23d', { p: [p[0], p[1] + .03, p[2]], s: .045 }]])), ...[[-.3, .45, -.72, .5], [.25, .85, -.72, -.3]].map(a => [G.box(.03, .35, .04, .01), '#6b5342', { p: [a[0], a[1], a[2]], r: [0, 0, a[3]] }]), ...[[-.5, .9, -.55], [.4, .55, -.72], [.1, 1.3, -.5]].map(a => [G.ball(10, 8), '#7cc653', { p: a, s: [.26, .12, .2] }])],
      anim: [[[[G.cyl(.13, .17, .36, 10), '#fff3dc', { p: [0, .12, 0] }], [new T.SphereGeometry(1, 20, 10, 0, 6.3, 0, 1.6), '#e23b4c', { p: [0, .25, 0], s: [.44, .36, .44], c2: '#ff6b62' }], ...[[0, .6, 0], [.28, .42, .16], [-.25, .45, .18], [.1, .42, -.3], [-.26, .4, -.2]].map(a => [G.ball(8, 6), '#ffffff', { p: a, s: .075 }])], [.1, 1.68, -.05], 'sway']] }),
    whirl: () => ({ parts: [
      [G.ball(), '#ffcf8f', { p: [0, .82, 0], s: [.78, .8, .74], c2: '#fff4dd' }], [G.ball(), '#ffffff', { p: [0, .65, .2], s: [.56, .52, .58] }],
      ...face(1, .66, .28, .95, '#ffab8f', { mouth: false, iris: '#b06a2c' }), [G.cone(.13, .26, 10), '#ff8a3c', { p: [0, .84, .82], r: [1.57, 0, 0] }],
      ...[-1, 1].map(x => [G.ball(14, 10), '#29b9ab', { p: [x * .74, .72, .1], s: [.16, .4, .5], r: [.5, 0, x * .3], c2: '#8ff0dc' }]),
      ...[-.2, 0, .2].map((x, i) => [G.drop(), '#ffcf8f', { p: [x, 1.5, .05], s: [.1, .34 - Math.abs(x) * .4, .1], r: [.2, 0, -x * 2.2], c2: '#fff4dd' }]), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => [G.ball(10, 8), ['#ff8a3c', '#ffd23f', '#35c4e8'][i], { p: [s * (.86 - i * .03), .5 + i * .02, -.05 - i * .17], s: [.06, .2, .1], r: [.8, 0, s * .2] }])), ...[...Array(7)].map((_, i) => [G.ball(8, 6), '#ffcf8f', { p: [(i % 4 - 1.5) * .17 + (i > 3 ? .08 : 0), i > 3 ? .42 : .56, .77 - Math.abs(i % 4 - 1.5) * .05], s: [.06, .035, .03] }]),
      ...[-.25, 0, .25].map((x, i) => [G.ball(10, 8), ['#29b9ab', '#ff8a3c', '#29b9ab'][i], { p: [x, .75, -.82], s: [.12, .15, .4], r: [.5, 0, 0] }])],
      anim: [[[[G.cyl(.05, .05, .5, 8), '#c98f4e', { p: [0, -.1, .1] }]], [0, 1.72, 0], 'none'], [[...['#ff5d6c', '#ffd23f', '#35c4e8', '#76cf4a'].map((c, i) => [G.flat([[0, 0], [.1, .62], [.5, .46], [.36, .1]], .06, .03), c, { r: [0, 0, i * Math.PI / 2] }]), [G.ball(10, 8), '#ffffff', { s: .11 }]], [0, 1.98, -.06], 'spin']] }),
    moon: () => { // 彎月身體＋睡帽
      const arc = []; for (let i = 0; i <= 18; i++) { const a = -.5 + i / 18 * 4.15; arc.push([Math.cos(a + .9) * .86, Math.sin(a + .9) * .86]); }
      for (let i = 14; i >= 0; i--) { const a = -.35 + i / 14 * 3.85; arc.push([Math.cos(a + .9) * .56 + .26, Math.sin(a + .9) * .56 + .1]); }
      return { parts: [
        [G.ball(), '#f5b52e', { p: [0, .78, 0], s: [.78, .8, .6], c2: '#fff0a0' }], [G.flat(arc, .34, .1), '#ffd95e', { p: [-.06, .86, -.42], s: 1.05, c2: '#fff6bd' }],
        ...face(.82, .56, .26, 1, '#ff9d7a', { iris: '#6a4fd0', brow: '#b87a18' }), ...arms('#ffd766', .74, .5, '#fff0a0'), ...[[-.55, .55, -.62, .11], [-.82, 1.05, -.38, .09], [-.3, .22, -.58, .08], [-.72, .8, -.6, .06]].map(a => [G.ball(12, 8), '#e2a835', { p: [a[0], a[1], a[2]], s: [a[3], a[3], .05] }]), [G.tor(.3, .05, 3.14, 16), '#9a86ff', { p: [0, .36, .5], r: [.3, 0, Math.PI] }], [G.star(.13, .06, .05), '#ffffff', { p: [0, .08, .58], e: 1.3 }]],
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
      else if (kind === 'tail') { o.rotation.y = Math.sin(t * 5) * .32; o.rotation.x = Math.sin(t * 7) * .06; }
      else if (kind === 'spin') o.rotation.z = t * (3 + k * 8);
    }
  }

  // 組合車體與車輪；車型在 cars.js
  function kart(paint, wheel, metal, car = 'classic') {
    const g = new T.Group(), hsl = {}; C(paint).getHSL(hsl); const tone = (l, m = 1) => '#' + new T.Color().setHSL(hsl.h, hsl.s, Math.min(m, l)).getHexString();
    const d = CARS.build[car](paint, tone(hsl.l * .62), tone(hsl.l * 1.1 + .04, .82));
    g.add(solid(d.parts, { mat: metal ? M.shiny : M.toy })); const wg = merge(CARS.wheelParts(wheel)), hull = merge([[G.cyl(.49, .49, .5, 20), INK, { r: [0, 0, 1.571] }]]);
    g.userData.wheels = d.wheels.map(([x, z, s]) => {
      const piv = new T.Group(), w = new T.Mesh(wg, M.toy); const h = new T.Mesh(hull, M.outline); h.castShadow = true; w.add(h); piv.add(w); piv.position.set(x, .46 * s, z); piv.scale.setScalar(s); g.add(piv); return { piv, w, front: z > 0, size: s };
    });
    g.userData.seat = d.seat; return g;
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
  function racer(m, paint, wheel, level = 1, car) {
    car = car || DATA.CARS[0]; const g = new T.Group(), k = kart(paint && paint.color || car.color || m.kart, wheel || DATA.WHEELS[0], paint && paint.metal, car.id), b = monster(m.id); grow(b, m, level);
    const [y, z] = k.userData.seat; b.position.set(0, y, z); b.scale.setScalar(1.08); g.add(k, b); g.userData = { kart: k, body: b, seat: y }; return g;
  }
  root.MODELS = { G, merge, solid, monster, animate, racer, kart, M, INK, C };
})(window);
