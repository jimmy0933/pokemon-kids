# 天空、地面、路面與角色皮膚的貼圖：python3 tools/real/surface.py 暫存資料夾
import json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/assets/real/')
def save(n, a, q=92): Image.fromarray(np.asarray(a).clip(0, 255).astype('u1')).save(OUT + n + '.webp', quality=q, method=5)

def hdr(p): # Radiance RGBE
    b = open(p, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); _, h, _, w = b[i:j].split(); h, w = int(h), int(w); d = np.frombuffer(b, 'u1', offset=j + 1); o = 0; out = np.zeros((h, 4, w), 'u1')
    for y in range(h):
        o += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[o]); o += 1
                if n > 128: out[y, c, x:x + n - 128] = d[o]; o += 1; x += n - 128
                else: out[y, c, x:x + n] = d[o:o + n]; o += n; x += n
    out = out.transpose(0, 2, 1).astype('f4'); return out[..., :3] * np.exp2(out[..., 3:] - 136)
SKY = dict(meadow=('kloofendal_48d_partly_cloudy_puresky', 1.6), jungle=('kloppenheim_06_puresky', 1), beach=('table_mountain_2_puresky', 1), candy=('qwantani_dusk_2_puresky', 1.5), desert=('rustig_koppie_puresky', .95), volcano=('belfast_sunset_puresky', .9), night=('qwantani_dusk_2_puresky', .5))
def skies():
    info = {}
    for t, (n, e) in SKY.items():
        a = hdr(f'{SRC}/s/{n}.hdr'); h, w, _ = a.shape; L = gaussian_filter(a.mean(-1), 3); y, x = np.unravel_index(L[:h // 2].argmax(), (h // 2, w)); u, v = (x + .5) / w, (y + .5) / h
        th = (u - .5) * 2 * np.pi; el = (.5 - v) * np.pi; info[t] = {'u': float(u), 'el': float(el)}; up = a[:h // 2]; a = a / np.median(up.mean(-1)) * .30 * e; a = np.where(a > .6, .6 + (1 - np.exp(-(a - .6) / .45)) * .4, a)
        a = np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055) * 255; save('sky_' + t, a, 90); H = a[int(h * .46):int(h * .495)].mean((0, 1)); info[t]['horizon'] = '#%02x%02x%02x' % tuple(int(v) for v in H)
    print(info)

def rgb(n, k='d', s=1024): return np.asarray(Image.open(f'{SRC}/t/{n}_{k}.jpg').convert('RGB').resize((s, s), Image.LANCZOS))
GROUND = dict(meadow=('leafy_grass', 'sparse_grass', 'aerial_rocks_02'), jungle=('forrest_ground_01', 'brown_mud_leaves_01', 'mossy_rock'), beach=('aerial_beach_01', 'coast_sand_01', 'rock_08'), candy=('snow_02', 'sand_01', 'rock_08'), desert=('red_sand', 'dirt_floor', 'rock_face'), reef=('aerial_beach_01', 'coast_sand_01', 'mossy_rock'), volcano=('burned_ground_01', 'lichen_rock', 'lichen_rock'), night=('leafy_grass', 'cobblestone_square', 'aerial_rocks_02'), snow=('snow_02', 'snow_field_aerial', 'lichen_rock'), space=('moon_01', 'moon_dusted_02', 'rock_08'))
ROAD = dict(meadow='asphalt_02', jungle='cobblestone_floor_04', beach='asphalt_04', candy='cobblestone_square', desert='dirt_floor', reef='cobblestone_square', volcano='worn_asphalt', night='clean_asphalt', snow='clean_asphalt', space='metal_plate')
def surfaces():
    for n in {x for v in GROUND.values() for x in v} | set(ROAD.values()):
        a = rgb(n).astype(float); save('s_' + n, a * (118 / a.mean()) ** .55, 90) # 亮度拉近，遊戲裡再調色
        r = np.asarray(Image.open(f'{SRC}/t/{n}_r.jpg').convert('L').resize((1024, 1024), Image.LANCZOS)) if os.path.exists(f'{SRC}/t/{n}_r.jpg') else np.full((1024, 1024), 200); N = rgb(n, 'n').copy(); N[..., 2] = r; save('s_' + n + '_n', N, 90) # 藍色放粗糙度
    print(json.dumps({'ground': GROUND, 'road': ROAD})) # 貼到 game/scripts/surface.gd

S = 512
def pack(name, h, k, lum=None): # 紅綠：凹凸；藍：明暗
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1); m = h if lum is None else lum; m = (m - m.mean()) / (m.std() + 1e-6) * .17 + .5; save('k_' + name, np.stack([dx / l * .5 + .5, dy / l * .5 + .5, m], -1) * 255, 95)
def noise(sx, sy, seed=0): return (lambda a: (a - a.mean()) / a.std())(gaussian_filter(np.random.default_rng(seed).normal(size=(S, S)), (sy, sx), mode='wrap'))
def cells(n, jit=.8, seed=0, ay=1.0): # 可無縫接續的細胞圖
    r = np.random.default_rng(seed); g = np.stack(np.meshgrid(range(n), range(n)), -1).reshape(-1, 2).astype(float); g[:, 0] += (g[:, 1] % 2) * .5; g = (g + .5 + (r.random(g.shape) - .5) * jit) / n % 1; t = np.concatenate([g + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); y, x = np.mgrid[:S, :S] / S; d, i = cKDTree(t * [1, ay]).query(np.stack([x, y * ay], -1).reshape(-1, 2), k=2); return d[:, 0].reshape(S, S) * n, d[:, 1].reshape(S, S) * n, i[:, 0].reshape(S, S) % len(g)
def skins():
    a, b, i = cells(15, .55, 1); e = np.clip((b - a) / .34, 0, 1); rnd = np.random.default_rng(2).random(400)[i]; pack('scale', gaussian_filter(e ** .5 * .8 + (1 - a) * .35, .8, mode='wrap') + noise(1.5, 1.5, 3) * .012, 9, e * .6 + rnd * .5) # 鱗片
    f = noise(1.1, 16, 4) + noise(2.2, 26, 5) * .7; pack('fur', f * .11, 9, f + noise(20, 30, 6) * .8) # 毛皮
    y, x = np.mgrid[:S, :S] / S; n = 10; fy0 = np.full((S, S), -1.0); h = np.zeros((S, S)) # 羽毛：上排蓋住下排
    for row in range(-3, n + 1):
        for c in (0, .5):
            if (row % 2) * .5 != c: continue
            fx = (x * n + c) % 1 - .5; fy = y * n - row; end = 1.75 - (np.abs(fx) * 1.75) ** 2.2 * .8; on = (fy > 0) & (fy < end) & (fy > fy0) & (fy < 1.75); e = np.clip((end - fy) / .22, 0, 1); v = e ** .5 * .55 + .12 * np.exp(-(fx / .03) ** 2) + np.sin((fy * 1.2 - np.abs(fx) * 1.6) * 55) * .035
            # 上排（row 小）延伸較長，所以 fy 較大的蓋在上面
            h = np.where(on, v, h); fy0 = np.where(on, fy, fy0)
    pack('feather', gaussian_filter(h, .8, mode='wrap'), 7)
    a, b, i = cells(34, .9, 7); pack('leather', gaussian_filter(np.clip((b - a) / .3, 0, 1), .8, mode='wrap') * .5 + noise(6, 6, 8) * .05, 5) # 皮膚細紋
    f = noise(1.5, 30, 9) * .5 + noise(7, 7, 10) * .3; a, b, i = cells(40, 1, 11); pack('plant', f * .05 + np.exp(-(a / .16) ** 2) * .22, 7, f + noise(28, 28, 12)) # 植物表皮
    a, b, i = cells(5, 1, 13); c = np.exp(-((b - a) / .02) ** 2); a2, b2, _ = cells(11, 1, 14); c2 = np.exp(-((b2 - a2) / .025) ** 2) * (noise(40, 40, 15) > .3); pack('ice', noise(14, 14, 16) * .12 - c * .25 - c2 * .1, 5, c * 2 + c2 + noise(18, 18, 17) * .5) # 冰裂紋
    a, b, i = cells(13, 1, 18); pack('jelly', np.exp(-(a / .2) ** 2) * .2 + noise(24, 24, 19) * .3, 3) # 果凍
    pack('sugar', noise(1.2, 1.2, 20) * .1 + noise(5, 5, 21) * .1, 4)
    wv = np.sin(x * 2 * np.pi * 64) * np.sin(y * 2 * np.pi * 64); pack('cloth', wv * .12 + noise(10, 10, 22) * .05, 4)
    for n, t, z in (('rock', 'rock_08', 1), ('coal', 'lichen_rock', 1), ('bark', 'bark_brown_02', 1), ('sand', 'coast_sand_01', 1)):
        N = rgb(t, 'n', S).astype(float); l = rgb(t, 'd', S).astype(float).mean(-1); l = (l - l.mean()) / l.std() * .15 + .5; save('k_' + n, np.dstack([N[..., 0], N[..., 1], l * 255]), 95)
if __name__ == '__main__':
    for f in sys.argv[2:] or ('skies', 'surfaces', 'skins'): globals()[f]()
