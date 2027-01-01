// 在瀏覽器裡把造型、貼圖、聲音轉成原生遊戲用的素材。由 bake.js 呼叫。
(function () {
  'use strict';
  const T = THREE, { G, M } = MODELS, out = {}, b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
  const r3 = v => Math.round(v * 1000) / 1000, hex = c => '#' + new T.Color(c).getHexString();
  // 原生版可以用更圓滑的模型，遠處由引擎自動簡化
  const fine = (n, k) => Math.ceil(n * k), g0 = { ...G };
  G.ball = (w = 28, h = 20) => g0.ball(fine(w, 1.3), fine(h, 1.3)); G.cyl = (a, b, h, n = 18) => g0.cyl(a, b, h, n > 7 ? fine(n, 1.4) : n); G.cone = (r, h, n = 18) => g0.cone(r, h, n > 7 ? fine(n, 1.4) : n);

  // 車漆用標記色，權重存進 UV，遊戲裡再上色
  const TOKEN = { '#paint': [1, 0, 0], '#paintD': [0, 1, 0], '#paintL': [0, 0, 1] }, srgb = v => { v = Math.max(0, Math.min(1, v)); return v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055; };
  const big = parts => parts.filter(([geo, , o = {}]) => { geo.computeBoundingSphere(); const k = typeof o.s === 'number' ? o.s : o.s ? Math.max(...o.s) : 1; return geo.boundingSphere.radius * k > .24; });

  // 合併零件並焊接頂點：pos3 nor3 col4(sRGB, 發光) paint3
  function bakeMesh(parts, o = {}) {
    const key = new Map(), pos = [], nor = [], col = [], pw = [], idx = [], m = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), n = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    for (const [geo, color, a = {}] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo, W = [0, 0, 0], tok = c => TOKEN[c] || W, base = c => TOKEN[c] ? new T.Color(0, 0, 0) : new T.Color(c), c1 = base(color), c2 = base(a.c2 || color), w1 = tok(color), w2 = tok(a.c2 || color), em = Math.min(1, (a.e || 1) / 8);
      const s = typeof a.s === 'number' ? [a.s, a.s, a.s] : a.s || [1, 1, 1]; m.compose(new T.Vector3(...(a.p || [0, 0, 0])), q.setFromEuler(e.set(...(a.r || [0, 0, 0]))), new T.Vector3(...s)); nm.getNormalMatrix(m);
      const P = g.attributes.position, N = g.attributes.normal, flip = m.determinant() < 0; g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = g.boundingBox.max.y - y0 || 1; let tri = [];
      for (let i = 0; i < P.count; i++) {
        const t = (P.getY(i) - y0) / yh; v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        const rgb = ['r', 'g', 'b'].map(k => srgb(c1[k] + (c2[k] - c1[k]) * t)), w = a.eye ? [P.getX(i) * .5 + .5, P.getY(i) * .5 + .5, P.getZ(i) > 0 ? 1 : .5] : a.m ? [...a.m, 0] : o.mon ? [.3, .3, 0] : [0, 1, 2].map(k => w1[k] + (w2[k] - w1[k]) * t);
        const id = [v.x, v.y, v.z, n.x, n.y, n.z].map(x => Math.round(x * 400)).join() + rgb.map(x => Math.round(x * 60)).join() + em + w.map(x => Math.round(x * 30)).join();
        let j = key.get(id); if (j === undefined) { j = pos.length / 3; key.set(id, j); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(...rgb, em); pw.push(...w); }
        tri.push(j); if (tri.length === 3) { if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) idx.push(...(flip ? tri : [tri[0], tri[2], tri[1]])); tri = []; }
      }
    }
    return { pos, nor, col, pw, idx, ...o };
  }

  // 雕塑：把大塊零件融合成一體的表面（距離場加表面網格），接縫平滑、皮膚連續
  function sculpt(parts, sk, h) {
    const E = [], rest = [], tints = [], holes = [], m = new T.Matrix4(), q = new T.Quaternion(), c = x => { const k = new T.Color(x); return [k.r, k.g, k.b]; };
    for (const part of parts) { const [g, color, o = {}] = part, s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s || [1, 1, 1], P = g.parameters || {}, box = g.userData.box;
      if (o.eye) holes.push([...o.p, s[0] * 1.25]); if (o.m && o.m[1] > .7) holes.push([...o.p, Math.max(...s) * 1.1]);
      if (o.tint) { tints.push([...o.p, s[0], c(color), o.tint]); continue; }
      const full = g.type === 'SphereGeometry' && (P.thetaLength || 9) > 3.1 || g.type === 'IcosahedronGeometry', R = P.radius || 1, size = box ? Math.min(...box.slice(0, 3)) / 2 * Math.min(...s) : Math.min(...s) * R, large = box ? Math.max(...box.slice(0, 3)) / 2 : Math.max(...s) * R;
      if (o.f || o.eye || o.e || !(full || box) || !(size > .1 || large > .25 && size > .07)) { rest.push(part); continue; }
      q.setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))); m.compose(new T.Vector3(...(o.p || [0, 0, 0])), q, new T.Vector3(1, 1, 1)).invert(); E.push({ m: [...m.elements], r: box ? box.slice(0, 3).map((v, i) => v / 2 * s[i]) : s.map(v => v * R), b: box ? box[3] : 0, a: c(color), z: c(o.c2 || color) }); }
    const n3 = (x, y, z) => Math.sin(x * 5.1 + Math.sin(y * 4.3 + z * 2.1) * 1.7) * Math.cos(z * 4.7 + Math.sin(x * 3.9 + y * 2.3) * 1.5) + .5 * Math.sin(y * 11 + Math.sin(z * 9 + x * 7) * 1.4) * Math.cos(x * 10.3 + Math.sin(y * 8.1) * 1.3);
    const one = (e, x, y, z) => { const M = e.m, X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14], [a, b, c] = e.r; e.y = Math.max(0, Math.min(1, Y / b * .5 + .5));
      if (e.b) { const u = Math.abs(X) - a + e.b, v = Math.abs(Y) - b + e.b, w = Math.abs(Z) - c + e.b; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - e.b; }
      const k0 = Math.hypot(X / a, Y / b, Z / c), k1 = Math.hypot(X / a / a, Y / b / b, Z / c / c); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
    const dist = (x, y, z) => { let d = 9; for (const e of E) { const v = one(e, x, y, z), t = Math.max(0, Math.min(1, .5 + .5 * (d - v) / sk.k)); d = d * (1 - t) + v * t - sk.k * t * (1 - t); } return d - (sk.rough ? n3(x, y, z) * sk.rough : 0); };
    const lo = [-1.5, -.45, -1.3], N = [3, 3.1, 2.6].map(v => Math.ceil(v / h)), W = N[0] + 1, H = W * (N[1] + 1), F = new Float32Array(H * (N[2] + 1)); for (let k = 0; k <= N[2]; k++) for (let j = 0; j <= N[1]; j++) for (let i = 0; i <= N[0]; i++) F[i + j * W + k * H] = dist(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    const id = new Int32Array(F.length).fill(-1), out = { pos: [], nor: [], col: [], pw: [], idx: [] }, C8 = [0, 1, W, W + 1, H, H + 1, H + W, H + W + 1], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) { const o = i + j * W + k * H; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of ED) { const u = F[o + C8[a]], v = F[o + C8[b]]; if (u < 0 === v < 0) continue; const t = u / (u - v), l = (q, s) => (q >> s) & 1; x += l(a, 0) + (l(b, 0) - l(a, 0)) * t; y += l(a, 1) + (l(b, 1) - l(a, 1)) * t; z += l(a, 2) + (l(b, 2) - l(a, 2)) * t; n++; } if (!n) continue;
      let p = [lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h], g; const e = .012, grad = () => { const g = [dist(p[0] + e, p[1], p[2]) - dist(p[0] - e, p[1], p[2]), dist(p[0], p[1] + e, p[2]) - dist(p[0], p[1] - e, p[2]), dist(p[0], p[1], p[2] + e) - dist(p[0], p[1], p[2] - e)], l = Math.hypot(...g) || 1; return g.map(v => v / l); };
      g = grad(); const d = dist(...p); p = p.map((v, q) => v - g[q] * d); g = grad();
      let c = [0, 0, 0], w = 0; for (const q of E) { const v = Math.exp(-Math.max(-.05, one(q, ...p)) / .028); w += v; for (let s = 0; s < 3; s++) c[s] += v * (q.a[s] + (q.z[s] - q.a[s]) * q.y); } c = c.map(v => v / w); for (const [X, Y, Z, R, tc, am] of tints) { const v = am * Math.max(0, 1 - Math.hypot(p[0] - X, p[1] - Y, p[2] - Z) / R) ** 1.2; c = c.map((q, s) => q + (tc[s] - q) * v); }
      let fur = 1; for (const [X, Y, Z, R] of holes) fur = Math.min(fur, Math.max(0, (Math.hypot(p[0] - X, p[1] - Y, p[2] - Z) - R) / .13)); id[o] = out.pos.length / 3; out.pos.push(...p); out.nor.push(...g); out.col.push(...c.map(srgb), .125); out.pw.push(1, .2, 0); (out.fur = out.fur || []).push(fur); }
    const quad = (a, b, c, d, f) => { a = id[a]; b = id[b]; c = id[c]; d = id[d]; if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? out.idx.push(a, b, c, a, c, d) : out.idx.push(a, c, b, a, d, c); };
    for (let k = 1; k < N[2]; k++) for (let j = 1; j < N[1]; j++) for (let i = 1; i < N[0]; i++) { const o = i + j * W + k * H, s = F[o] < 0; if (s !== F[o + 1] < 0) quad(o - W - H, o - H, o, o - W, !s); if (s !== F[o + W] < 0) quad(o - 1 - H, o - 1, o, o - H, !s); if (s !== F[o + H] < 0) quad(o - 1 - W, o - W, o, o - 1, !s); }
    return { out, rest };
  }
  const join = (a, b) => { const n = a.pos.length / 3; for (const k of ['pos', 'nor', 'col', 'pw']) a[k] = a[k].concat(b[k]); a.idx = a.idx.concat(b.idx.map(i => i + n)); return a; };
  const creature = (name, parts, sk, h = .05) => { const { out, rest } = sculpt(parts, sk, h); emit(name, occlude(join(out, bakeMesh(rest, { mon: 1 })))); if (sk.fur && !/_\d$/.test(name)) { const f = sculpt(parts, sk, .085).out; f.pw = f.fur.flatMap(v => [v, 0, 0]); emit(name + '_fur', occlude(f)); } };

  // 環境遮蔽：從 72 個方向拍深度圖，看每個頂點被擋住多少
  const rdr = new T.WebGLRenderer({ antialias: false }), RS = 384, rt = new T.WebGLRenderTarget(RS, RS, { type: T.FloatType, magFilter: T.NearestFilter, minFilter: T.NearestFilter }), buf = new Float32Array(RS * RS * 4);
  const dm = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float z; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); z = -p.z; gl_Position = projectionMatrix*p; }', fragmentShader: 'varying float z; void main(){ gl_FragColor = vec4(z,0.,0.,1.); }' });
  const DIRS = [...Array(72)].map((_, i) => { const y = 1 - (i + .5) / 36, a = i * 2.39996, r = Math.sqrt(1 - y * y); return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  function occlude(b, ground) {
    const n = b.pos.length / 3, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3)); g.setIndex(b.idx); g.computeBoundingSphere(); const { center: c, radius: R } = g.boundingSphere, sc = new T.Scene(), cam = new T.OrthographicCamera(-R, R, R, -R, 0, R * 4), v = new T.Vector3(); sc.add(new T.Mesh(g, dm));
    const vis = new Float32Array(n), tot = new Float32Array(n), eps = R * .018; rdr.setClearColor(0xffffff, 1);
    for (const d of DIRS) {
      cam.position.copy(c).addScaledVector(d, R * 2); cam.up.set(0, Math.abs(d.y) > .95 ? 0 : 1, Math.abs(d.y) > .95 ? 1 : 0); cam.lookAt(c); cam.updateMatrixWorld(); rdr.setRenderTarget(rt); rdr.setClearColor(0xffffff, 1); rdr.clear(); rdr.render(sc, cam); rdr.readRenderTargetPixels(rt, 0, 0, RS, RS, buf);
      const far = ground && d.y < -.05 ? .35 : 1; // 從地面來的光較弱
      for (let i = 0; i < n; i++) { const w = b.nor[i * 3] * d.x + b.nor[i * 3 + 1] * d.y + b.nor[i * 3 + 2] * d.z; if (w <= .02) continue; tot[i] += w; v.set(b.pos[i * 3] + b.nor[i * 3] * eps * .6, b.pos[i * 3 + 1] + b.nor[i * 3 + 1] * eps * .6, b.pos[i * 3 + 2] + b.nor[i * 3 + 2] * eps * .6).applyMatrix4(cam.matrixWorldInverse); const x = Math.min(RS - 1, Math.max(0, Math.floor((v.x / R * .5 + .5) * RS))), y = Math.min(RS - 1, Math.max(0, Math.floor((v.y / R * .5 + .5) * RS))), z = buf[(y * RS + x) * 4]; if (z === 1 && buf[(y * RS + x) * 4 + 1] === 1 || -v.z <= z + eps) vis[i] += w * far; }
    }
    rdr.setRenderTarget(null); g.dispose(); b.ao = [...vis].map((x, i) => tot[i] ? Math.min(1, x / tot[i]) : 1); return b;
  }
  const pack = b => { // 檔頭：頂點數、索引數；接著各欄位
    const n = b.pos.length / 3, u = new ArrayBuffer(12 + n * (12 + 12 + 4 + 16) + b.idx.length * 4), dv = new DataView(u); let o = 0; dv.setUint32(0, n, true); dv.setUint32(4, b.idx.length, true); dv.setUint32(8, b.uv ? 1 : 0, true); o = 12;
    const f = a => { new Float32Array(u, o, a.length).set(a); o += a.length * 4; }; f(b.pos); f(b.nor); new Uint8Array(u, o, n * 4).set(b.col.map(x => Math.round(Math.max(0, Math.min(1, x)) * 255))); o += n * 4;
    const uv = []; for (let i = 0; i < n; i++) uv.push(...(b.uv ? [b.uv[i * 2], b.uv[i * 2 + 1], 0, 1] : [b.pw[i * 3], b.pw[i * 3 + 1], b.pw[i * 3 + 2], b.ao ? b.ao[i] : 1])); f(uv); new Uint32Array(u, o, b.idx.length).set(b.idx); return new Uint8Array(u);
  };
  const files = {}; let tris = 0;
  const emit = (name, b) => { files['mesh/' + name + '.bin'] = b64(pack(b)); tris += b.idx.length / 3; };
  const solid = (name, parts, ground = false, hull = true) => { emit(name, occlude(bakeMesh(parts), ground)); const h = big(parts); if (hull && h.length) emit(name + '_hull', bakeMesh(h.map(p => [p[0], '#2a2140', { ...p[2], c2: null, e: 1 }]))); };

  out.models = () => {
    const d = { mon: {}, car: {}, tones: {}, wheel: {} };
    for (const m of DATA.MONSTERS) { const b = MODELS.BODY[m.id](); const sk = MODELS.SKIN[m.id]; creature('mon_' + m.id, b.parts, sk); d.mon[m.id] = b.anim.map(([parts, p, kind, sign], i) => { parts.some(x => x[0].type === 'SphereGeometry' && Math.min(...[x[2].s || 1].flat()) > .12) && !(m.id === 'bubble') ? creature(`mon_${m.id}_${i}`, parts, { k: .1, rough: 0 }, .045) : emit(`mon_${m.id}_${i}`, occlude(bakeMesh(parts, { mon: 1 }))); return { mesh: `mon_${m.id}_${i}`, p, kind, sign: sign || 0 }; });
      solid(`cape_${m.id}`, [[G.flat([[-.3, 0], [.3, 0], [.62, -.95], [.32, -.82], [0, -1.02], [-.32, -.82], [-.62, -.95]], .05, .03), m.dark, { c2: m.color }]]); }
    solid('collar', [[G.tor(.6, .09), '#ffd23f', { p: [0, .32, 0], r: [1.57, 0, 0], s: [1.15, 1.15, 1] }], [G.star(.2, .1, .08), '#fff0a0', { p: [0, .32, .76] }]]);
    for (const s of [-1, 1]) emit(s < 0 ? 'wing_l' : 'wing_r', bakeMesh([[G.flat([[0, 0], [s * .5, .75], [s * 1.35, 1.15], [s * 1.15, .68], [s * 1.5, .5], [s * 1.05, .22], [s * 1.2, -.1], [s * .5, -.18]], .03, 0), '#ffffff']]));
    emit('halo', bakeMesh([[G.tor(.95, .035, 6.3, 40), '#ffffff']]));
    for (const c of DATA.CARS) { const k = CARS.build[c.id]('#paint', '#paintD', '#paintL'); solid('car_' + c.id, k.parts, true); d.car[c.id] = { seat: k.seat, wheels: k.wheels }; }
    for (const w of DATA.WHEELS) emit('wheel_' + w.id, occlude(bakeMesh(CARS.wheelParts(w))));
    emit('wheel_hull', bakeMesh([[G.cyl(.49, .49, .5, 20), '#2a2140', { r: [0, 0, 1.571] }]]));
    for (const c of [...DATA.CARS, ...DATA.PAINTS].map(x => x.color).concat(DATA.MONSTERS.map(m => m.kart)).filter(Boolean)) { const h = {}; new T.Color(c).getHSL(h); const tone = (l, m = 1) => '#' + new T.Color().setHSL(h.h, h.s, Math.min(m, l)).getHexString(); d.tones[c] = [c, tone(h.l * .62), tone(h.l * 1.1 + .04, .82)]; }
    solid('star', [[G.star(.85, .42, .24), '#ffb81f', { c2: '#fff07a' }]]); solid('bean', [[G.ball(12, 10), '#6cc240', { s: .8, c2: '#d2f78c' }]]); emit('shell', bakeMesh([[G.ball(24, 16), '#ffffff']]));
    return d;
  };

  const { PROPS, FAUNA, SWAY, OBST } = { ...THEMES, PROPS: WORLD.PROPS }, val = p => typeof p === 'function' ? p() : p;
  out.shared = () => {
    for (const k of new Set(Object.values(THEMES.THEMES).flatMap(t => t.decor.map(d => d[0])).filter(k => !k.startsWith('r_')))) emit('p_' + k, occlude(bakeMesh(val(PROPS[k])), true));
    for (const k in FAUNA) emit('f_' + k, occlude(bakeMesh(FAUNA[k]())));
    const cs = ['#ff5d6c', '#ffc23d', '#4fc18b', '#35a8f0', '#a56bff'];
    emit('p_arch', occlude(bakeMesh([...Array(12)].flatMap((_, i) => { const a = i / 12 * Math.PI, g = new T.TorusGeometry(10.6, .95, 16, 7, Math.PI / 12); return [[g, ['#d8dde2', '#c8413c', '#d8dde2', '#2b6ca8'][i % 4], { r: [0, 0, a], s: [1, .92, 1] }], [new T.TorusGeometry(10.6, 1.0, 14, 1, .012), '#8a9098', { r: [0, 0, a], s: [1, .92, 1] }]]; })), true));
    solid('gate', [-1, 1].flatMap(x => [[G.cyl(.7, .85, 9, 16), '#ff5a5f', { p: [x * 10.4, 4.2, 0], c2: '#ff8f7a' }], ...[1.6, 4, 6.4].map(y => [G.cyl(.82, .85, .9, 16), '#ffffff', { p: [x * 10.4, y, 0] }]), [G.ball(16, 12), '#ffd23f', { p: [x * 10.4, 9.4, 0], s: 1.15, c2: '#fff0a0' }], [G.box(20.4, .22, .9, .1), '#ffd23f', { p: [0, 7.6 + x * 1.6, 0] }]]), true);
    solid('pole', [[G.cyl(.13, .13, 2.4, 8), '#ffffff', { p: [0, 1.2, 0] }], [G.box(3.9, 2.1, .2, .1), '#2a2140', { p: [0, 2.9, .1] }]], true);
    [['#ff6478', '#ffffff'], ['#ffc23d', '#ff7a4f'], ['#5b7cfa', '#a5e6ff'], ['#4fc18b', '#fff3b0']].forEach((cs, i) => emit('balloon_' + i, occlude(bakeMesh([...[...Array(10)].map((_, j) => [new T.SphereGeometry(1, 4, 20, j * .6283, .6283), cs[j % 2], { s: [5, 5.8, 5] }]), [G.cone(2.6, 3.4, 12), cs[0], { p: [0, -5.4, 0], r: [Math.PI, 0, 0] }], [G.box(1.8, 1.4, 1.8, .3), '#a86a42', { p: [0, -8.6, 0] }], ...[-1, 1].flatMap(x => [-1, 1].map(z => [G.cyl(.05, .05, 2, 5), '#6b5342', { p: [x * .8, -7.2, z * .8] }]))]))));
    emit('volcano', occlude(bakeMesh([[G.cyl(16, 62, 74, 24), '#4a2f50', { p: [0, 30, 0], c2: '#a8606c' }], [G.cyl(15, 15, 2, 24), '#ffb52e', { p: [0, 67, 0], e: 2.5 }], ...[0, 1.3, 2.4, 3.6, 5].map((a, i) => [G.box(4, 34 + i * 4, 3, 1.4), '#ff7a2e', { p: [Math.sin(a) * (25 + i), 48 - i * 2, Math.cos(a) * (25 + i)], r: [Math.cos(a) * -.56, 0, Math.sin(a) * .56], c2: '#ffd04a', e: 2 }])])));
    emit('lanterns', bakeMesh([...[...Array(9)].flatMap((_, i) => { const x = (i - 4) * 2.5, y = 6.6 + (x / 10) ** 2 * 1.9; return [[G.ball(12, 9), i % 2 ? '#ff4a3c' : '#ffb52e', { p: [x, y, 0], s: [.62, .55, .62], c2: i % 2 ? '#ff9a5c' : '#fff0a8', e: 2.4 }], [G.cyl(.24, .24, .12, 8), '#7a3a20', { p: [x, y + .55, 0] }], [G.cyl(.05, .02, .5, 5), '#ffd23f', { p: [x, y - .75, 0], e: 1.6 }], [G.box(2.55, .05, .05, .01), '#d8c8a0', { p: [x, y + .65, 0], r: [0, 0, x * .038] }]]; }), ...[-1, 1].map(s => [G.cyl(.16, .22, 9.4, 8), '#8a3a34', { p: [s * 11, 4.4, 0] }])]));
    [['#ff8a5c', '#ffd98a', '#ffe9c4'], ['#3fb8e8', '#c4fff0', 0], ['#c25cf0', '#ffc0ea', '#b8a0ff'], ['#5fd38a', '#f0ffc4', 0]].forEach(([a, b, rg], k) => emit('planet_' + k, bakeMesh([[G.ball(48, 32), a, { c2: b }], ...[...Array(5)].map((_, i) => [G.tor(Math.sqrt(1 - ((i - 2) * .32) ** 2) * .985, .035, 6.3, 48), i % 2 ? a : b, { p: [0, (i - 2) * .32, 0], r: [1.571, 0, 0], s: [1, 1, 2.6] }]), ...(rg ? [[G.tor(1.65, .16, 6.3, 72), rg, { r: [1.571, 0, 0], s: [1, 1, .12] }], [G.tor(2, .09, 6.3, 72), b, { r: [1.571, 0, 0], s: [1, 1, .15] }]] : [])])));
    emit('cloud', occlude(bakeMesh([[0, 0, 0, 5], [5, -.6, 0, 3.8], [-5, -.8, .5, 3.6], [2, 2.2, -.5, 3.6], [-2.5, 1.6, .5, 3.3], [7.6, -1.4, .4, 2.2], [-7.8, -1.5, 0, 2.1]].map(a => [G.ball(18, 13), '#ffffff', { p: [a[0], a[1], a[2]], s: [a[3], a[3] * .72, a[3]] }]))));
    return {};
  };

  // 每條賽道：路線、地形、擺放位置
  out.track = ({ id }) => {
    const def = DATA.TRACKS.find(x => x.id === id);
    const t = TRACK.build(def), th = THEMES.THEMES[def.id], pal = def.pal, R = TRACK.rng(def.seed * 77), S = t.S, sm = T.MathUtils.smoothstep, mk = { mesh: [] };
    const nearest = (x, z) => { let b = 1e9, bi = 0; for (let i = 0; i < t.N; i++) { const q = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (q < b) { b = q; bi = i; } } return { dist: Math.sqrt(b), p: S[bi] }; };
    const hill = (x, z) => Math.sin(x * .031 + 1) * Math.cos(z * .027) * 5 + Math.sin(x * .067 + z * .05) * 2.4;
    const ridge = (x, z) => { let v = 0, a = .55, f = .0085; for (let i = 0; i < 4; i++) { v += a * (1 - Math.abs(Math.sin(x * f + Math.sin(z * f * 1.3 + i) * 1.1 + i * 2) * Math.cos(z * f * .9 + Math.sin(x * f * .8) * 1.2))); a *= .46; f *= 2.1; } return v; };
    const heightAt = (x, z) => { const n = nearest(x, z), k = sm(n.dist, 15, 62), rad = Math.hypot(x, z); let far = hill(x, z) * th.amp + th.base; if (th.far) far = th.far(far, n.dist, rad); if (th.mount) far += sm(n.dist, 62, 190) * th.mount * (.25 + .75 * ridge(x, z)) * (.55 + .45 * sm(rad, 150, 340)); return { h: (n.p.y - 1.3) * (1 - k) + far * k, dist: n.dist }; };
    // 地形切成 5×5 塊，看不到的不畫
    const W = 780, Q = 40, C5 = 5, st = W / (Q * C5), a = new T.Color(pal.ground), b = new T.Color(pal.ground2), H = new Map(), hh = (i, j) => { const k = i * 1000 + j; if (!H.has(k)) H.set(k, heightAt(i * st - W / 2, j * st - W / 2)); return H.get(k); };
    for (let cx = 0; cx < C5; cx++) for (let cz = 0; cz < C5; cz++) {
      const m = { pos: [], nor: [], col: [], uv: [], idx: [] };
      for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { const I = cx * Q + i, J = cz * Q + j, x = I * st - W / 2, z = J * st - W / 2, o = hh(I, J), nx = hh(Math.max(0, I - 1), J).h - hh(I + 1, J).h, nz = hh(I, Math.max(0, J - 1)).h - hh(I, J + 1).h, n = new T.Vector3(nx, st * 2, nz).normalize();
        m.pos.push(x, o.h, z); m.nor.push(n.x, n.y, n.z); const c = a.clone().lerp(b, Math.max(0, Math.min(1, .5 + Math.sin(x * .09) * Math.cos(z * .11) * .45 + (1 - n.y) * 1.2))); m.col.push(srgb(c.r), srgb(c.g), srgb(c.b), 1); m.uv.push(x / 10, z / 10);
        if (i < Q && j < Q) { const k = j * (Q + 1) + i; m.idx.push(k, k + 1, k + Q + 1, k + 1, k + Q + 2, k + Q + 1); } }
      emit(`t_${def.id}_g${cx}${cz}`, m); mk.mesh.push(`g${cx}${cz}`);
    }
    // 沿著賽道的帶狀面：[d, y, u, 顏色]，分 8 段
    const ribbon = (name, cols, rep) => { const Z = 8; for (let z = 0; z < Z; z++) { const m = { pos: [], nor: [], col: [], uv: [], idx: [] }, i0 = Math.floor(z * t.N / Z), i1 = Math.floor((z + 1) * t.N / Z), w = cols.length;
      for (let i = i0; i <= i1; i++) { const p = S[i % t.N]; cols.forEach(([d, y, u, c], k) => { const A = cols[Math.max(0, k - 1)], B = cols[Math.min(w - 1, k + 1)], run = B[0] - A[0], rise = B[1] - A[1], n = new T.Vector3(-p.slope * p.tx + rise / run * p.tz, 1, -p.slope * p.tz - rise / run * p.tx).normalize(), cc = new T.Color(c || '#ffffff');
        m.pos.push(p.x - p.tz * d, p.y + y, p.z + p.tx * d); m.nor.push(n.x, n.y, n.z); m.col.push(srgb(cc.r), srgb(cc.g), srgb(cc.b), 1); m.uv.push(u, i / t.N * rep); if (k < w - 1 && i < i1) { const j = (i - i0) * w + k; m.idx.push(j, j + w, j + 1, j + 1, j + w, j + w + 1); } }); }
      emit(`t_${def.id}_${name}${z}`, m); } };
    ribbon('road', [-8.1, -5, -2, 2, 5, 8.1].map(d => [d, .02 + (1 - (d / 8.1) ** 2) * .06, d / 16 + .5]), Math.round(t.L / 14));
    for (const s of [-1, 1]) { const o = s < 0 ? 'L' : 'R', ord = q => s < 0 ? [...q].reverse().map(x => [-x[0], ...x.slice(1)]) : q; ribbon('curb' + o, ord([[7.98, .02, 0], [8.25, .2, .3], [8.6, .3, .5], [8.95, .26, .8], [9.2, .05, 1]]), Math.round(t.L / 5)); ribbon('side' + o, ord([[9.05, .1, .9, pal.shoulder], [11, -.25, 1.1, pal.shoulder], [14, -1.3, 1.4, pal.shoulder], [17.5, -3, 1.75, pal.ground]]), Math.round(t.L / 10)); }

    const lists = {}, SEC = 24, put = (mesh, i, m, tint = 1) => { const k = mesh + '|' + Math.floor((i % t.N) / t.N * SEC); (lists[k] = lists[k] || []).push(...m.map(r3), r3(tint)); }, spots = [];
    for (const [kind, count, lo, hi, size] of th.decor) { let n = 0;
      for (let tries = 0; tries < count * 14 && n < count; tries++) {
        const i = Math.floor(R() * t.N), p = S[i], side = R() < .5 ? -1 : 1, off = lo + (hi - lo) * R() * R(), d = off * side, x = p.x - p.tz * d, z = p.z + p.tx * d, o = heightAt(x, z); if (o.dist < lo - .6 || o.h < -3.6 && pal.water) continue;
        const bg = size * (.75 + R() * .55), foot = /^r_(grass|dry)$/.test(kind) ? .35 : /^r_(gazania|ursinia|dandelion|periwinkle|weed|fern|shell|succulent|rooibos|spurge)$/.test(kind) ? .8 : /^r_(moss|stone|boulder|red|rocks|slab|moon|log|cliff)$/.test(kind) ? bg * .5 : /^r_(crate|barrel|bush|pachira|lamp)$/.test(kind) ? 1.5 : ['grass', 'reed'].includes(kind) ? .5 : ['flowers', 'bush', 'shell', 'star', 'fern', 'gumdrop', 'anemone', 'dryBush', 'alienPlant', 'crate'].includes(kind) ? 1.4 : ['house', 'mesa'].includes(kind) ? 6.5 * size : ['stall', 'longneck', 'ribs', 'dome'].includes(kind) ? 4 * size : 3 * size;
        if (spots.some(s => Math.hypot(s[0] - x, s[1] - z) < (s[2] + foot) * .75)) continue; spots.push([x, z, foot]);
        let y = o.h; if (o.dist < 17.5) y = Math.max(y, nearest(x, z).p.y + .1 - (o.dist - 9) / 8 * 2.7);
        const face = kind === 'fence' ? Math.atan2(p.tx, p.tz) + Math.PI / 2 : ['mill', 'snowman', 'igloo', 'stall', 'house', 'longneck', 'dome', 'clam', 'tent', 'donut', 'lolly', 'fanCoral', 'r_lamp', 'r_crate'].includes(kind) ? Math.atan2(p.x - x, p.z - z) : R() * 6.28;
        const vr = THEMES.VARIANTS[kind] || [''], mesh = kind.startsWith('r_') ? kind + vr[Math.floor(R() * vr.length)] : 'p_' + kind, low = kind === 'r_cliff' ? bg * .12 : .12; put(mesh, i, [x, y - low, z, face, bg, bg * (.9 + R() * .25), bg], .82 + R() * .3); n++; } }
    const at = (mesh, s, d = 0, y = 0) => { const p = t.pos(s, d); put(mesh, Math.floor(t.wrap(s) / t.ds), [p.x, p.y + y, p.z, Math.atan2(p.tx, p.tz), 1, 1, 1]); };
    for (const f of [.25, .5, .75]) at('p_arch', t.L * f);
    if (th.lanterns) for (let s = 40; s < t.L - 20; s += 46) at('lanterns', s);
    const IS = { desert: ['r_red', 3.1], volcano: ['r_boulder', 3.1], space: ['r_moon1', 3.2, 'r_moon3', 2.7], snow: ['r_stone_0', 3.1, 'r_stone_1', 2.9] }[def.id] || ['r_moss_0', 3.2, 'r_moss_2', 3];
    for (const f of t.forks) for (let i = 0; i <= 15; i++) { const s = f.a + (f.b - f.a) * i / 15, q = t.pos(s, 0), k = i % 2 * 2 % IS.length, g = IS[k + 1] * (.88 + R() * .2); put(IS[k], Math.floor(t.wrap(s) / t.ds), [q.x, q.y - .1, q.z, Math.atan2(q.tx, q.tz) + 1.57 + (R() - .5) * .5, g, g * 1.1, g * .85], .85 + R() * .3); }
    emit(`p_post_${def.id}`, bakeMesh([[G.cyl(.13, .16, .8, 8), '#f4f4fa', { p: [0, .4, 0] }], [G.cyl(.15, .15, .2, 8), pal.curbB, { p: [0, .62, 0] }], [G.ball(10, 8), th.stud, { p: [0, .92, 0], s: .2, e: th.glow ? 3 : 1.25 }]]));
    for (let i = 0; i < Math.floor(t.L / 9); i++) for (const d of [-9.5, 9.5]) at(`p_post_${def.id}`, i * 9 + 4, d);
    const cone = { meadow: [[G.cone(.85, 1.7, 16), '#ff7a2f', { p: [0, .95, 0] }], [G.cyl(.46, .6, .36, 16), '#ffffff', { p: [0, .95, 0] }], [G.box(2, .2, 2, .08), '#e85a1c', { p: [0, .1, 0] }]], beach: [[G.ball(18, 14), '#ff5d6c', { p: [0, .95, 0], s: .95 }], [G.ball(18, 14), '#ffffff', { p: [0, .95, 0], s: [.5, .99, .99] }], [G.ball(12, 8), '#35a8f0', { p: [0, .95, 0], s: [1, .45, .9] }]],
      volcano: [[G.rock(1, 1), '#3a2747', { p: [0, .8, 0], c2: '#8d5a76' }], [G.box(.2, 1, .2, .05), '#ff9b2e', { p: [.2, 1, -.8], r: [.3, 0, .5], e: 2 }], [G.box(.2, .8, .2, .05), '#ff9b2e', { p: [-.4, .9, -.75], r: [.3, 0, -.4], e: 2 }]], snow: [[G.ball(16, 12), '#cfe6ff', { p: [0, .9, 0], s: 1, c2: '#ffffff' }], [G.ball(12, 8), '#e4f1ff', { p: [.8, .4, .2], s: .45, c2: '#ffffff' }]] }[def.id] || OBST[def.id]();
    solid('cone_' + def.id, cone, true);
    const fa = []; if (th.fauna) { const [kind, n, high] = th.fauna, far = kind === 'butterfly' || kind === 'fish' ? 12 : 26; for (let i = 0; i < n; i++) { const p = t.pos(R() * t.L, (R() < .5 ? -1 : 1) * (9.5 + R() * far)); fa.push(...[p.x, p.y + high * (.55 + R() * .8), p.z, R() * 6.28, 2 + R() * 4, .35 + R() * .5, .85 + R() * .7].map(r3)); } }
    const { decor, far, shape, mount, ...theme } = th;
    return { id: def.id, name: def.name, laps: def.laps, pal, theme, L: t.L, ds: t.ds, S: S.flatMap(p => [p.x, p.y, p.z, p.tx, p.tz, p.k, p.slope].map(v => Math.round(v * 1e5) / 1e5)), forks: t.forks, items: t.items.map(i => [i.type, r3(i.s), r3(i.d)]), place: Object.entries(lists).map(([k, v]) => [k.split('|')[0], ...[v]]), fauna: fa, sway: Object.fromEntries(th.decor.filter(d => SWAY[d[0]]).flatMap(d => d[0].startsWith('r_') ? (THEMES.VARIANTS[d[0]] || ['']).map(v => [d[0] + v, SWAY[d[0]]]) : [['p_' + d[0], SWAY[d[0]]]])) };
  };

  // 貼圖與法線圖
  const img = (name, c, type = 'image/webp', q = .93) => { files[name] = c.toDataURL(type, q).split(',')[1]; };
  function normalMap(name, src, k) { // 由明暗推算凹凸
    const w = src.width, h = src.height, blur = document.createElement('canvas'); blur.width = w; blur.height = h; const bg = blur.getContext('2d'); bg.filter = 'blur(1.6px)'; for (const x of [-w, 0, w]) for (const y of [-h, 0, h]) bg.drawImage(src, x, y);
    const d = bg.getImageData(0, 0, w, h).data, o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'), im = g.createImageData(w, h), L = (x, y) => { const i = (((y + h) % h) * w + (x + w) % w) * 4; return (d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1) / 255; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (L(x - 1, y) - L(x + 1, y)) * k, dy = (L(x, y + 1) - L(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; im.data[i] = (dx / l * .5 + .5) * 255; im.data[i + 1] = (dy / l * .5 + .5) * 255; im.data[i + 2] = (1 / l * .5 + .5) * 255; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); img(name, o, 'image/webp', .95);
  }
  out.textures = () => {
    for (const k of new Set(Object.values(THEMES.THEMES).map(t => t.ground))) { const c = WORLD.groundTex(k); img(`tex/ground_${k}.webp`, c); normalMap(`tex/ground_${k}_n.webp`, c, 5); }
    for (const d of DATA.TRACKS) { const k = THEMES.THEMES[d.id].road; img(`tex/road_${d.id}.webp`, WORLD.roadSurface(d.pal, k)); normalMap(`tex/road_${d.id}_n.webp`, WORLD.roadSurface({ ...d.pal, line: 'rgba(0,0,0,0)', flat: 1 }, k), ['cobble', 'wafer', 'panel', 'shell'].includes(k) ? 9 : 5); }
    const cv = (n, w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); img(`tex/${n}.webp`, c); };
    cv('banner', 1024, 160, (g, w, h) => { g.fillStyle = '#2a2140'; g.fillRect(0, 0, w, h); for (let x = 0; x < 32; x++) for (let y = 0; y < 5; y++) if ((x + y) % 2 && (x < 5 || x > 26)) { g.fillStyle = '#fff'; g.fillRect(x * 32, y * 32, 32, 32); } g.fillStyle = '#ffd23f'; g.font = '900 122px Round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('怪獸衝衝', w / 2, h / 2 + 4); });
    cv('arrow', 512, 256, g => { g.scale(2, 2); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#2a2140'; for (const [x, s] of [[70, -1], [186, 1]]) { g.beginPath(); g.moveTo(x + s * 42, 64); g.lineTo(x - s * 12, 18); g.lineTo(x - s * 12, 46); g.lineTo(x - s * 40, 46); g.lineTo(x - s * 40, 82); g.lineTo(x - s * 12, 82); g.lineTo(x - s * 12, 110); g.closePath(); g.fill(); } });
    cv('pad', 256, 256, g => { g.scale(2, 2); const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#ff9a1f'); l.addColorStop(.5, '#ffdf3f'); l.addColorStop(1, '#ff9a1f'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 17; g.lineJoin = 'round'; for (const y of [30, 94]) { g.beginPath(); g.moveTo(22, y + 20); g.lineTo(64, y - 18); g.lineTo(106, y + 20); g.stroke(); } });
  };
  out.audio = async () => { for (const [n, b] of Object.entries(await AUDIO.render())) { const d = b.getChannelData(0), u = new Int16Array(d.length); for (let i = 0; i < d.length; i++) u[i] = Math.max(-1, Math.min(1, d[i])) * 32767; files[`audio/${n}.pcm`] = b64(new Uint8Array(u.buffer)); } };
  window.BAKE = async (what, arg) => { for (const k in files) delete files[k]; const data = await out[what](arg); return { data, files, tris }; };
})();
