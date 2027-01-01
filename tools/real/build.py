# 把 Poly Haven 的掃描模型與貼圖，轉成手機跑得動的版本：python3 tools/real/build.py 暫存資料夾 [名稱…]
# 樹與草：葉叢拍成卡片，再擺回原本的位置；岩石：精簡網格，保留掃描貼圖與凹凸。
import json, os, struct, sys, zlib
import numpy as np
from PIL import Image, ImageFilter
SRC = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); BIN = ROOT + '/build/mesh/'; TEX = ROOT + '/game/assets/real/'
os.makedirs(BIN, exist_ok=True); os.makedirs(TEX, exist_ok=True)
T = {5126: ('f4', 4), 5125: ('u4', 4), 5123: ('u2', 2), 5121: ('u1', 1)}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def img(p, size=None, mode='RGB'):
    i = Image.open(p)
    if i.mode.startswith('I'): i = Image.fromarray((np.asarray(i, float) / 257).clip(0, 255).astype('u1')) # 16 位元灰階
    i = i.convert(mode); return i.resize((size, size), Image.LANCZOS) if size else i

class Model: # 讀 glTF，攤平成三角形
    def __init__(s, name, pick=None):
        d = f'{SRC}/m/{name}/'; g = json.load(open(d + name + '.gltf')); b = open(d + g['buffers'][0]['uri'], 'rb').read(); s.dir = d; s.prims = []; s.mats = []
        for m in g['materials']:
            t = m['pbrMetallicRoughness']['baseColorTexture']['index']; s.mats.append((m['name'], d + g['images'][g['textures'][t]['source']]['uri']))
        def acc(i):
            a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t, z = T[a['componentType']]; n = N[a['type']]; return np.frombuffer(b, t, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
        for n in g['nodes']:
            if 'mesh' not in n or pick and not any(n['name'].endswith(x) or n['name'].endswith(x + '_LOD0') for x in pick): continue
            sc = np.array(n.get('scale', [1, 1, 1])); q = n.get('rotation', [0, 0, 0, 1]); x, y, z, w = q
            R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            for p in g['meshes'][n['mesh']]['primitives']:
                A = p['attributes']; s.prims.append({'node': n['name'], 'mat': p['material'], 'pos': acc(A['POSITION']) * sc @ R.T, 'nor': acc(A['NORMAL']) @ R.T, 'uv': acc(A['TEXCOORD_0']).astype(float), 'idx': acc(p['indices']).reshape(-1, 3).astype('i8')})
    def rgba(s, mat): # 顏色加上透明遮罩
        name, p = s.mats[mat]; c = np.asarray(img(p)); a = None
        for f in sorted(os.listdir(s.dir)):
            if f.endswith('.png') and (f.lower() in ('alpha.png', 'opacity.png') or f.split('_alpha')[0] in os.path.basename(p) and '_alpha' in f): a = np.asarray(img(s.dir + f, c.shape[0], 'L'))
        return np.dstack([c, a if a is not None else np.full(c.shape[:2], 255, 'u1')])

def write(name, pos, nor, uv, col, idx, lod=False):
    n = len(pos); f = lambda a, t='<f4': np.ascontiguousarray(a, t).tobytes(); idx = np.asarray(idx).reshape(-1, 3)[:, [0, 2, 1]] # 引擎以順時針為正面
    open(BIN + name + '.bin', 'wb').write(struct.pack('<3I', n, idx.size, 3 if lod else 2) + f(pos) + f(nor) + f((np.clip(col, 0, 1) * 255).round(), 'u1') + f(np.hstack([uv, np.zeros_like(uv)])) + f(idx, '<u4')); print(f'{name}: {idx.size // 3} 面')

def raster(tris, uvs, texs, mats, right, up, c, half, res): # 大量小三角形：撒點加深度排序，不需要顯示卡
    fwd = np.cross(right, up); P = tris - c; S = np.stack([P @ right, P @ up, P @ fwd], -1); A, B = S[:, 1] - S[:, 0], S[:, 2] - S[:, 0]; a2 = np.abs(A[:, 0] * B[:, 1] - A[:, 1] * B[:, 0]) / 2 * (res / (2 * half)) ** 2
    k = np.minimum(np.ceil(a2 * 4 + 2).astype(int), 4000); t = np.repeat(np.arange(len(tris)), k); r = np.random.default_rng(1).random((len(t), 2)); m = r.sum(1) > 1; r[m] = 1 - r[m]; w = np.column_stack([1 - r.sum(1), r])
    s = np.einsum('ij,ijk->ik', w, S[t]); u = np.einsum('ij,ijk->ik', w, uvs[t]); X = ((s[:, 0] / half * .5 + .5) * res).astype(int); Y = ((.5 - s[:, 1] / half * .5) * res).astype(int); col = np.zeros((len(t), 4), 'f4')
    for q in np.unique(mats): x = texs[q]; h, W = x.shape[:2]; i = mats[t] == q; col[i] = x[(np.floor((u[i, 1] % 1) * h)).astype(int) % h, (np.floor((u[i, 0] % 1) * W)).astype(int) % W]
    ok = (col[:, 3] > 110) & (X >= 0) & (X < res) & (Y >= 0) & (Y < res); X, Y, z, col = X[ok], Y[ok], s[ok, 2], col[ok]; o = np.argsort(z); out = np.zeros((res, res, 4), 'f4'); shade = (z[o] - z.min()) / (np.ptp(z) + 1e-6) if len(z) else z
    out[Y[o], X[o]] = np.column_stack([col[o, :3] * (.62 + .38 * shade[:, None]), np.full(len(o), 255)]); return out # 後排葉子暗一點，有層次

def finish(a, size): # 縮小並把顏色往外擴，邊緣不會有黑邊
    i = a.reshape(size, a.shape[0] // size, size, a.shape[1] // size, 4); al = i[..., 3:].sum((1, 3)); c = (i[..., :3] * i[..., 3:]).sum((1, 3)) / np.maximum(al, 1); al = al[..., 0] / (i.shape[1] * i.shape[3]); k = al > 8
    filled = c * k[..., None]; w = k.astype('f4')
    for r in (1, 2, 4, 8, 16, 32, 64):
        b = [np.asarray(Image.fromarray((filled[..., j] * 1.).astype('f4')).filter(ImageFilter.BoxBlur(r))) if False else box(filled[..., j], r) for j in range(3)]; bw = box(w, r); m = (w == 0) & (bw > 1e-4)
        for j in range(3): filled[..., j][m] = (b[j][m] / bw[m])
        w = np.where(m, 1, w)
    al = np.clip((al - 30) * 1.7, 0, 255); return np.dstack([filled, al]).clip(0, 255).astype('u1')
def box(a, r):
    from scipy.ndimage import uniform_filter; return uniform_filter(a, r * 2 + 1, mode='constant')
def decimate(pos, uv, idx, target, err=.2):
    import meshoptimizer as mo
    i = idx.astype('u4').ravel(); v = np.ascontiguousarray(pos, 'f4'); out = np.zeros_like(i); n = mo.simplify(out, i, v, target_index_count=target * 3, target_error=err)
    if n > target * 4.5: o2 = np.zeros_like(i); n2 = mo.simplify_sloppy(o2, i, v, target_index_count=target * 3, target_error=1.0); out, n = (o2, n2) if n2 > target else (out, n)
    return out[:n].reshape(-1, 3).astype('i8')
def compact(idx, *at): u, inv = np.unique(idx, return_inverse=True); return inv.reshape(-1, 3), *[a[u] for a in at]
def normals(pos, idx):
    key = np.unique(pos.round(5), axis=0, return_inverse=True)[1].ravel(); f = np.cross(pos[idx[:, 1]] - pos[idx[:, 0]], pos[idx[:, 2]] - pos[idx[:, 0]]); n = np.zeros((key.max() + 1, 3))
    for k in range(3): np.add.at(n, key[idx[:, k]], f)
    n = n[key]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def parts(idx, n): # 每片相連的葉子
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    i, j = np.concatenate([idx[:, 0], idx[:, 1]]), np.concatenate([idx[:, 1], idx[:, 2]]); return connected_components(coo_matrix((np.ones(len(i), 'i1'), (i, j)), (n, n)), directed=False)[1]
def kmeans(x, k, r, it=8):
    from scipy.spatial import cKDTree
    c = x[r.choice(len(x), k, replace=False)].astype(float)
    for _ in range(it): l = cKDTree(c).query(x)[1]; n = np.bincount(l, minlength=k); s = np.stack([np.bincount(l, x[:, j], k) for j in range(3)], 1); c = np.where(n[:, None] > 0, s / np.maximum(n, 1)[:, None], c)
    return c, cKDTree(c).query(x)[1]

def save_atlas(name, a, n=None):
    Image.fromarray(a).save(f'{TEX}{name}.webp', quality=92, method=5, alpha_quality=90, exact=True)
    if n is not None: Image.fromarray(n).save(f'{TEX}{name}_n.webp', quality=92, method=5)

# 樹：貼圖左上是樹幹，其他三格是葉叢；h 是遊戲裡的高度
def tree(out, src, leaf, trunk, h, k, pick=None, branch=(), ttri=700, spread=1.25, quads=3, leaf_gain=(1, 1, 1), up=.35):
    r = np.random.default_rng(zlib.crc32(out.encode())); m = Model(src, pick); q = [p for p in m.prims]; allp = np.concatenate([p['pos'] for p in q]); lo, hi = allp.min(0), allp.max(0); sc = h / (hi[1] - lo[1])
    tp = [p for p in q if p['mat'] in trunk]; base = np.concatenate([p['pos'] for p in tp]); low = base[base[:, 1] < lo[1] + (hi[1] - lo[1]) * .06]; off = np.array([low[:, 0].mean(), lo[1], low[:, 2].mean()])
    V, U, C, M, lab, cnt = [], [], [], [], [], 0
    for p in q:
        if p['mat'] not in (*leaf, *branch): continue
        x = (p['pos'] - off) * sc; l = parts(p['idx'], len(x)); cen = np.stack([np.bincount(l, x[:, j]) for j in range(3)], 1) / np.bincount(l)[:, None]; t = l[p['idx'][:, 0]]
        V.append(x[p['idx']]); U.append(p['uv'][p['idx']]); M.append(np.full(len(p['idx']), p['mat'])); C.append(cen[t] if p['mat'] in leaf else x[p['idx']].mean(1))
    V, U, M, C = map(np.concatenate, (V, U, M, C)); lm = np.isin(M, leaf); cc, _ = kmeans(C[lm], k, r)
    from scipy.spatial import cKDTree
    l = cKDTree(cc).query(C)[1]; texs = {i: m.rgba(i).astype('f4') for i in (*leaf, *branch)}
    for i in leaf: texs[i][..., :3] = (texs[i][..., :3] * leaf_gain).clip(0, 255)
    crown = np.median(cc, 0); atlas = np.zeros((1024, 1024, 4), 'u1'); size = np.array([np.percentile(np.abs(C[(l == i) & lm] - cc[i]).max(1), 92) if (l == i).any() else 0 for i in range(k)]); order = np.argsort(-np.bincount(l[lm], minlength=k)); reps = order[[k // 12, k // 6, k // 4]]
    for n, i in enumerate(reps):
        out_d = cc[i] - crown; out_d[1] = 0; out_d /= np.linalg.norm(out_d) + 1e-6; hf = size[i] * 1.3; w = l == i; a = finish(raster(V[w], U[w], texs, M[w], out_d, np.array([0, 1., 0]), cc[i], hf, 1024), 512); y, x = divmod(n + 1, 2); atlas[y * 512:y * 512 + 512, x * 512:x * 512 + 512] = a
    pos, nor, uv, col, idx = [], [], [], [], []; n0 = 0; rad = np.linalg.norm(cc - crown, axis=1).max()
    for p in tp: # 樹幹：貼圖重複超過一次的先取一段
        i = decimate(p['pos'], p['uv'], p['idx'], ttri // len(tp)); i, x, u = compact(i, p['pos'], p['uv']); x = (x - off) * sc; n = normals(x, i)
        if u.min() < -.02 or u.max() > 1.02: u = np.column_stack([np.abs((u[:, 0] % 2) - 1), np.abs((u[:, 1] % 2) - 1)])
        pos.append(x); nor.append(n); uv.append((u * .96 + .02) * .5); d = np.clip(np.linalg.norm(x - crown, axis=1) / rad, 0, 1); col.append(np.column_stack([np.where(x[:, 1] > crown[1] - rad * .5, .45 + .4 * d, .85), np.clip(x[:, 1] / h, 0, 1) * .6, np.zeros(len(x)), np.ones(len(x))])); idx.append(i + n0); n0 += len(x)
    atlas[:512, :512] = np.dstack([np.asarray(img(m.mats[tp[0]['mat']][1], 512)), np.full((512, 512), 255, 'u1')])
    for i in range(k):
        if size[i] <= 0: continue
        o = cc[i] - crown; o[1] *= .5; o /= np.linalg.norm(o) + 1e-6; a = np.arctan2(o[2], o[0]); hf = max(size[i] * 1.3, np.median(size)) * spread * (.9 + r.random() * .25)
        for z in range(quads):
            b = a + z * np.pi / quads + r.normal() * .2; rt = np.array([np.cos(b), r.normal() * .12, np.sin(b)]); u_ = np.array([r.normal() * .15, 1, r.normal() * .15]); rt /= np.linalg.norm(rt)
            if z == 2: u_ = np.cross(rt, [0, 1, 0]) + np.array([0, .5, 0]) # 一片接近水平，俯看也有葉子
            u_ -= rt * (u_ @ rt); u_ /= np.linalg.norm(u_); ty, tx = divmod(r.integers(3) + 1, 2); fl = r.random() < .5 and z > 0
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                x = cc[i] + rt * sx * hf + u_ * sy * hf; n = (x - crown) * [1, .8, 1]; n /= np.linalg.norm(n) + 1e-6; n = n * (1 - up) + np.array([0, up, 0]); d = np.clip(np.linalg.norm((x - crown)) / rad, 0, 1.1); hh = np.clip((x[1] - (crown[1] - rad)) / (2 * rad), 0, 1)
                pos.append(x[None]); nor.append(n[None] / np.linalg.norm(n)); uv.append(np.array([[(tx + .5 + (-sx if fl else sx) * .49) * .5, (ty + .5 - sy * .49) * .5]])); col.append(np.array([[.25 + .5 * d + .25 * hh, np.clip(x[1] / h, 0, 1), 1, r.random()]]))
            idx.append(np.array([[0, 1, 2], [0, 2, 3]]) + n0); n0 += 4
    write(out, *map(np.concatenate, (pos, nor, uv, col, idx))); save_atlas(out, atlas)

# 小植物：整株從側面拍成卡片，幾片交叉；tiles 每格是一種
def cards(out, src, picks, h, blades=3, per=1, wide=1.0, gain=(1, 1, 1), jitter=0.0, clump=1):
    r = np.random.default_rng(zlib.crc32(out.encode())); atlas = np.zeros((512, 1024, 4), 'u1') if len(picks) > 1 else np.zeros((512, 512, 4), 'u1'); asp = []
    for n, pk in enumerate(picks[:2]):
        m = Model(src, pk); V, U, M = [], [], []
        for c in range(clump):
            for p in m.prims:
                x = p['pos'].copy(); a = r.random() * 6.28 if clump > 1 else 0; x -= [*(x.mean(0) * [1, 0, 1])]; s = .75 + r.random() * .5 if clump > 1 else 1; x = np.column_stack([x[:, 0] * np.cos(a) - x[:, 2] * np.sin(a), x[:, 1], x[:, 0] * np.sin(a) + x[:, 2] * np.cos(a)]) * s; w0 = np.ptp(p['pos'][:, 1]); x[:, 0] += r.normal() * jitter * w0; x[:, 2] += r.normal() * jitter * w0
                V.append(x[p['idx']]); U.append(p['uv'][p['idx']]); M.append(np.full(len(p['idx']), p['mat']))
        V, U, M = map(np.concatenate, (V, U, M)); texs = {i: m.rgba(i).astype('f4') for i in np.unique(M)}
        for i in texs: texs[i][..., :3] = (texs[i][..., :3] * gain).clip(0, 255)
        y0, y1 = V[..., 1].min(), V[..., 1].max(); xx = V[..., 0]; half = max((y1 - y0) / 2, np.percentile(np.abs(xx), 99.7)); c = np.array([0, y0 + half * .99, 0]); atlas[:, n * 512:n * 512 + 512] = finish(raster(V, U, texs, M, np.array([1., 0, 0]), np.array([0, 1., 0]), c, half, 2048 if len(V) < 60000 else 1024), 512); asp.append(half * 2 / (y1 - y0))
    pos, nor, uv, col, idx = [], [], [], [], []; n0 = 0; nt = len(asp)
    for b in range(blades * per):
        t = b % nt; s = h * asp[t] * (.85 + r.random() * .3); a = b * np.pi / blades + r.normal() * .15; rt = np.array([np.cos(a), 0, np.sin(a)]); f = np.array([-np.sin(a), 0, np.cos(a)]); o = f * r.normal() * .12 * s
        for sx, sy in ((-1, 0), (1, 0), (1, 1), (-1, 1)): pos.append(o + rt * sx * s / 2 * wide + np.array([0, sy * s, 0]) + f * sy * s * .12 * (1 if b % 2 else -1)); nor.append([rt[0] * sx * .25, 1, rt[2] * sx * .25]); uv.append([(t + .5 + sx * .495) / nt, 1 - sy * .99 - .005]); col.append([.55 + .45 * sy, sy, 1, r.random()])
        idx.append(np.array([[0, 1, 2], [0, 2, 3]]) + n0); n0 += 4
    write(out, np.array(pos), np.array(nor) / np.linalg.norm(nor, axis=1, keepdims=True), np.array(uv), np.array(col), np.concatenate(idx)); save_atlas(out, atlas)

def plant(out, src, picks, h, gain=(1, 1, 1), tri=900): # 面數少的植物直接用原本的模型
    for n, pk in enumerate(picks):
        m = Model(src, [pk]); V = [(p['pos'], p['uv'], p['nor'], p['idx']) for p in m.prims]; k = np.cumsum([0] + [len(v[0]) for v in V]); x = np.concatenate([v[0] for v in V]); u = np.concatenate([v[1] for v in V]); nn = np.concatenate([v[2] for v in V]); i = np.concatenate([v[3] + o for v, o in zip(V, k)])
        if len(i) > tri * 1.3: i = decimate(x, u, i, tri); i, x, u, nn = compact(i, x, u, nn)
        x = x - [x[:, 0].mean(), x[:, 1].min(), x[:, 2].mean()]; s = h / x[:, 1].max(); x = x * s; nn = nn * .4 + [0, .6, 0]; nn /= np.linalg.norm(nn, axis=1, keepdims=True); y = x[:, 1] / h; write(f'{out}_{n}', x, nn, u, np.column_stack([.5 + .5 * y, y, np.ones(len(x)), np.ones(len(x))]), i)
    a = m.rgba(0); a = np.asarray(Image.fromarray(a).resize((512, 512), Image.LANCZOS)).copy(); a[..., :3] = (a[..., :3] * np.array(gain)).clip(0, 255); save_atlas(out, a)

def rock(out, src, pick, tri, size=1024, nsize=512, gain=(1, 1, 1), mat=None, unit=True, sink=.06, suffix=''):
    m = Model(src, pick); pr = [p for p in m.prims if mat is None or p['mat'] in mat]; k = np.cumsum([0] + [len(p['pos']) for p in pr]); x = np.concatenate([p['pos'] for p in pr]).astype(float); u = np.concatenate([p['uv'] for p in pr]); i = np.concatenate([p['idx'] + o for p, o in zip(pr, k)]); big = i
    if len(i) > tri: i = decimate(x, u, i, tri)
    i, x, u = compact(i, x, u); x -= [(x[:, 0].max() + x[:, 0].min()) / 2, x[:, 1].min(), (x[:, 2].max() + x[:, 2].min()) / 2]; x /= max(np.ptp(x[:, 0]), np.ptp(x[:, 2])) if unit is True else np.ptp(x[:, 1]) / unit; y = x[:, 1]; x[:, 1] -= y.max() * sink
    write(out + suffix, x, normals(x, i), u, np.column_stack([np.clip(.45 + y / (y.max() * .35), 0, 1), *[np.zeros(len(x))] * 2, np.ones(len(x))]), i, lod=True); p = m.mats[pr[0]['mat']][1]
    if suffix in ('', '_0'): c = (np.asarray(img(p, size), float) * gain).clip(0, 255).astype('u1'); save_atlas(out, c, np.asarray(img(p.replace('_diff_', '_nor_gl_'), nsize)))

def palm(out, h): # 椰子樹：樹幹用實拍樹皮，葉子逐片畫出小葉
    r = np.random.default_rng(3); S = 2048; a = np.zeros((S // 2, S, 4), 'f4'); yy, xx = np.mgrid[:S // 2, :S]; cy = S // 4
    from PIL import ImageDraw
    im = Image.new('RGBA', (S, S // 2)); d = ImageDraw.Draw(im)
    for n in range(330):
        t = n / 330; s = 1 if n % 2 else -1; x0 = 60 + t * (S - 200); L = (S // 4 - 20) * np.sin(np.pi * min(1, .12 + t * .86)) ** .6 * (.9 + r.random() * .12); ang = .95 - t * .55 + r.normal() * .05; ex = x0 + np.cos(ang) * L * .8; ey = cy + s * np.sin(ang) * L * 1.05; w = 9 + 5 * (1 - t); g = r.random(); c = (int(62 + 50 * g + 25 * t), int(98 + 48 * g), int(34 + 22 * g), 255); mx, my = (x0 * .5 + ex * .5), (cy * .5 + ey * .5) + s * 8
        d.polygon([(x0 - w, cy), (mx - w * .7, my), (ex, ey), (mx + w * .9, my), (x0 + w, cy)], fill=c); d.line([(x0, cy), (mx, my), (ex, ey)], fill=(c[0] + 34, c[1] + 34, c[2] + 20, 255), width=2)
    d.polygon([(0, cy - 15), (S - 120, cy - 3), (S - 120, cy + 3), (0, cy + 15)], fill=(158, 150, 82, 255)); f = np.asarray(im, 'f4'); f = np.dstack([finish(np.vstack([f, f * 0]), 1024)]); atlas = np.zeros((1024, 1024, 4), 'u1'); atlas[:512] = f[:512]; b = np.asarray(img(f'{SRC}/t/palm_tree_bark_d.jpg', 512)); atlas[512:, :512] = np.dstack([b, np.full((512, 512), 255, 'u1')]); atlas[512:, 512:] = atlas[512:, :512]
    for v in range(2):
        pos, nor, uv, col, idx = [], [], [], [], []; lean = .22 + v * .12; rings, seg = 14, 9; n0 = 0
        def trunk(t): return np.array([np.sin(t * 1.35) * h * lean, t * h * .82, np.sin(t * 2 + v) * h * .03])
        for i in range(rings + 1):
            t = i / rings; c = trunk(t); R = h * (.034 - .014 * t + .022 * np.exp(-t * 14)) * (1 + .05 * (i % 2))
            for j in range(seg + 1): q = j / seg * 6.2832; n = [np.cos(q), .05, np.sin(q)]; pos.append(c + np.array([np.cos(q) * R, 0, np.sin(q) * R])); nor.append(n); uv.append([j / seg * .98 + .01, .51 + (.48 * abs(((t * 4) % 2) - 1))]); col.append([.9 - .45 * (t > .9), t * .5, 0, 1])
        for i in range(rings):
            for j in range(seg): o = i * (seg + 1) + j; idx += [[o, o + seg + 1, o + 1], [o + 1, o + seg + 1, o + seg + 2]]
        n0 = len(pos); top = trunk(1.0); F = 17
        for k in range(F):
            a = k * 2.39996 + v; el = .95 - 1.25 * (k / F) + r.normal() * .08; L = h * (.5 + r.random() * .09); W = L * .25; dr = np.array([np.cos(a), 0, np.sin(a)]); sd = np.array([-np.sin(a), 0, np.cos(a)]); p = top.copy(); e = el; Sg = 7
            for s in range(Sg + 1):
                t = s / Sg; dd = dr * np.cos(e) + np.array([0, np.sin(e), 0]); nn = np.cross(sd, dd); nn = nn if nn[1] > 0 else -nn
                for z in (-1, 0, 1): pos.append(p + sd * z * W - nn * abs(z) * W * .42); nor.append(nn * .5 + np.array([0, .5, 0]) + sd * z * .3); uv.append([.005 + t * .985, (.5 + z * .49) * .5]); col.append([.55 + .45 * t, .6 + .6 * t, 1, r.random()])
                p = p + dd * L / Sg; e -= 1.9 / Sg * (.5 + t)
            for s in range(Sg):
                for z in range(2): o = n0 + s * 3 + z; idx += [[o, o + 1, o + 3], [o + 1, o + 4, o + 3]]
            n0 = len(pos)
        nor = np.array(nor); write(f'{out}_{v}', np.array(pos), nor / np.linalg.norm(nor, axis=1, keepdims=True), np.array(uv), np.array(col), np.array(idx))
    save_atlas(out, atlas)

def cactus(out): # 巨人柱：有稜有刺
    S = 512; r = np.random.default_rng(5); y, x = np.mgrid[:S, :S] / S; rib = np.abs(((x * 4) % 1) - .5) * 2; n = np.asarray(Image.fromarray((r.random((32, 128)) * 255).astype('u1')).resize((S, S), Image.BICUBIC), float) / 255; c = np.stack([72 + 52 * rib + 26 * n, 104 + 44 * rib + 26 * n, 62 + 24 * rib + 18 * n], -1); im = Image.fromarray(c.clip(0, 255).astype('u1'))
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for i in range(4):
        for j in range(22):
            X, Y = (i) * S / 4, j * S / 22 + (i % 2) * 11
            for X in (X, X + S):
                for k in range(9): a = k / 9 * 6.28 + r.random(); L = 8 + r.random() * 8; d.line([(X, Y), (X + np.cos(a) * L, Y + np.sin(a) * L)], fill=(232, 220, 180), width=1)
                d.ellipse([X - 3, Y - 3, X + 3, Y + 3], fill=(196, 176, 128))
    save_atlas(out, np.dstack([np.asarray(im), np.full((S, S), 255, 'u1')]), np.full((8, 8, 3), (128, 128, 255), 'u1'))
    def tube(P, R, ribs=14):
        pos, uv, idx = [], [], []; seg = ribs * 2; P = np.array(P, float); L = 0
        for i, p in enumerate(P):
            t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t); a = np.cross(t, [0, 0, 1]); a /= np.linalg.norm(a); b = np.cross(a, t); L += np.linalg.norm(p - P[max(i - 1, 0)])
            for j in range(seg + 1): q = j / seg * 6.2832; rr = R[i] * (1 if j % 2 == 0 else .8); pos.append(p + (a * np.cos(q) + b * np.sin(q)) * rr); uv.append([j / seg * ribs / 4, L * .35])
        for i in range(len(P) - 1):
            for j in range(seg): o = i * (seg + 1) + j; idx += [[o, o + 1, o + seg + 1], [o + 1, o + seg + 2, o + seg + 1]]
        return np.array(pos), np.array(uv), np.array(idx)
    def cap(a, b, r0, n=7): return [[*(np.array(a) + (np.array(b) - a) * t)] for t in np.linspace(0, 1, n)], [r0] * (n - 3) + [r0 * .93, r0 * .68, r0 * .08]
    for v, arms in enumerate([[(-1, 2.6, 2.6), (1, 3.5, 2.0)], [(1, 2.2, 3.0)], []]):
        H = 7.2 - v; P, R = cap([0, -.3, 0], [0, H, 0], .62, 10); A = [tube(P, R)]
        for s, y0, L in arms: p = [[s * .4, y0, 0], [s * 1.0, y0 + .05, 0], [s * 1.45, y0 + .35, 0], [s * 1.55, y0 + .9, 0], [s * 1.55, y0 + L * .8, 0], [s * 1.55, y0 + L * .93, 0], [s * 1.55, y0 + L, 0]]; A.append(tube(p, [.34, .37, .38, .38, .37, .25, .03], 10))
        k = np.cumsum([0] + [len(a[0]) for a in A]); x = np.concatenate([a[0] for a in A]); i = np.concatenate([a[2] + o for a, o in zip(A, k)]); n = normals(x, i); c = np.column_stack([np.clip(.5 + x[:, 1] / 2, 0, 1), x[:, 1].clip(0) * 0, np.zeros(len(x)), np.ones(len(x))]); f = np.cross(x[i[:, 1]] - x[i[:, 0]], x[i[:, 2]] - x[i[:, 0]]); cen = x[i].mean(1); write(f'{out}_{v}', x, n, np.concatenate([a[1] for a in A]), c, i, lod=True)

G = dict(
    tree=lambda: tree('r_tree', 'tree_small_02', (1,), (2,), 10.5, 120, branch=(0,), leaf_gain=(1.05, 1.12, .9)),
    oak=lambda: tree('r_oak', 'island_tree_01', (1,), (0,), 10, 120, branch=(2,), leaf_gain=(1.0, 1.1, .9), ttri=900),
    jungle=lambda: tree('r_jungle', 'island_tree_02', (1,), (0,), 9.5, 120, branch=(2,), leaf_gain=(.8, 1.12, .75), ttri=900),
    blossom=lambda: tree('r_blossom', 'jacaranda_tree', (2,), (1,), 10.5, 130, branch=(), leaf_gain=(1, 1, 1), ttri=900),
    fir=lambda: [tree(f'r_fir{n}', 'fir_sapling_medium', (1,), (0,), 14 - i * 3, 210, pick=[n], branch=(2,), ttri=300, spread=.78, up=.4, quads=2) for i, n in enumerate('ab')],
    pine=lambda: tree('r_pine', 'pine_sapling_small', (1,), (0,), 11, 110, pick=['_a'], ttri=300, spread=1.0, up=.45, quads=2),
    bush=lambda: tree('r_bush', 'searsia_lucida', (1,), (0,), 3.0, 34, pick=['_c'], branch=(2,), ttri=150, leaf_gain=(1.05, 1.15, .9), up=.5),
    spurge=lambda: cards('r_spurge', 'didelta_spinosa', [['medium'], ['small']], 1.9, wide=1.1),
    grass=lambda: cards('r_grass', 'grass_medium_01', [['mid_b', 'small_a', 'tall_b', 'tall_a'], ['large_b', 'tall_a']], 1.0, blades=3, per=1, clump=22, jitter=.55, wide=1.25, gain=(.95, 1.12, .8)),
    dry=lambda: cards('r_dry', 'grass_medium_02', [['_a', '_b', '_c'], ['_d', '_e']], 1.1, blades=3, clump=9, jitter=.5, wide=1.25, gain=(1.45, 1.35, 1.1)),
    rooibos=lambda: cards('r_rooibos', 'wild_rooibos_bush', [['_a'], ['_b']], 1.5),
    gazania=lambda: plant('r_gazania', 'flower_gazania', ['_a', '_b', '_c'], .8, gain=(1.15, 1.1, 1.05)),
    ursinia=lambda: cards('r_ursinia', 'flower_ursinia', [['_a'], ['_b']], .8, clump=3, jitter=.9, wide=1.3, gain=(1.15, 1.1, 1.1)),
    dandelion=lambda: cards('r_dandelion', 'dandelion_01', [['_a'], ['_b']], .9, clump=2, jitter=.5, gain=(1.1, 1.15, 1)),
    periwinkle=lambda: cards('r_periwinkle', 'periwinkle_plant', [['_02'], ['_01']], 1.1, clump=3, jitter=.5, gain=(1.1, 1.15, 1.05)),
    fern=lambda: plant('r_fern', 'fern_02', ['_a', '_d'], 1.25, gain=(1.1, 1.25, .95)),
    weed=lambda: cards('r_weed', 'weed_plant_02', [['_a'], ['_c']], 1.3, clump=3, jitter=.6, gain=(1, 1.15, .95)),
    pachira=lambda: cards('r_pachira', 'pachira_aquatica_01', [['_a'], ['_c']], 4.2, blades=4, gain=(1, 1.15, .9)),
    succulent=lambda: plant('r_succulent', 'cheiridopsis_succulent', ['_a', '_b'], .9, tri=700),
    palm=lambda: palm('r_palm', 11), cactus=lambda: cactus('r_cactus'),
    moss=lambda: [rock('r_moss', 'rock_moss_set_01', [f'rock0{i + 1}'], 420, suffix=f'_{i}') for i in range(4)],
    stone=lambda: [rock('r_stone', 'rock_moss_set_02', [f'rock{i}'], 420, suffix=f'_{n}') for n, i in enumerate(('08', '09', '12'))],
    boulder=lambda: rock('r_boulder', 'boulder_01', None, 900), red=lambda: rock('r_red', 'namaqualand_boulder_04', None, 800), rocks=lambda: rock('r_rocks', 'namaqualand_boulder_02', None, 1100), slab=lambda: rock('r_slab', 'namaqualand_boulder_05', None, 600, size=512), cliff=lambda: rock('r_cliff', 'namaqualand_cliff_01', None, 1800, nsize=1024, sink=.03),
    moon=lambda: [rock(f'r_moon{i}', f'moon_rock_0{i}', ['_LOD0'] if i != 1 else ['rock_01_LOD0'], 600, size=512) for i in (1, 3, 5)],
    shell=lambda: rock('r_shell', 'lambis_shell', None, 700, size=512), log=lambda: rock('r_log', 'dead_tree_trunk_02', None, 900, sink=.12),
    lamp=lambda: rock('r_lamp', 'street_lamp_01', None, 2600, size=512, unit=7.5, sink=0), crate=lambda: rock('r_crate', 'wooden_crate_01', None, 900, size=512, sink=0), barrel=lambda: rock('r_barrel', 'wooden_barrels_01', ['barrel01'], 700, size=512, sink=0))
if __name__ == '__main__':
    for k in sys.argv[2:] or G: G[k]()
