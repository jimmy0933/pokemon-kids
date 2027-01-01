# 下載 Poly Haven 的 CC0 素材：python3 tools/real/fetch.py 暫存資料夾
import json, os, sys, urllib.request, concurrent.futures as cf
OUT = sys.argv[1]
MODELS = '''tree_small_02 island_tree_01 island_tree_02 jacaranda_tree fir_sapling_medium pine_sapling_small dead_tree_trunk_02
searsia_lucida shrub_01 shrub_02 shrub_04 fern_02 grass_medium_01 grass_medium_02 grass_bermuda_01 flower_gazania flower_empodium flower_ursinia dandelion_01 periwinkle_plant
rock_moss_set_01 rock_moss_set_02 boulder_01 namaqualand_boulder_02 namaqualand_boulder_04 namaqualand_boulder_05 namaqualand_cliff_01 moon_rock_01 moon_rock_03 moon_rock_05
lambis_shell street_lamp_01 wooden_crate_01 wooden_barrels_01 pachira_aquatica_01 weed_plant_02 wild_rooibos_bush didelta_spinosa cheiridopsis_succulent'''.split()
TEX = '''leafy_grass sparse_grass forrest_ground_01 brown_mud_leaves_01 aerial_rocks_02 rock_face coast_sand_01 aerial_beach_01 sand_01 red_sand dry_riverbed_rock burned_ground_01 lichen_rock
snow_02 snow_field_aerial moon_01 moon_dusted_02 asphalt_02 asphalt_04 clean_asphalt worn_asphalt cobblestone_floor_04 cobblestone_square dirt_floor square_tiles metal_plate rock_08 mossy_rock bark_brown_02 palm_tree_bark'''.split()
SKY = 'kloofendal_48d_partly_cloudy_puresky citrus_orchard_puresky table_mountain_2_puresky belfast_sunset_puresky rustig_koppie_puresky industrial_sunset_02_puresky qwantani_dusk_2_puresky qwantani_night_puresky kloppenheim_06_puresky wasteland_clouds_puresky'.split()
def get(u):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=100).read()
        except Exception as e: err = e
    raise err
def save(p, u):
    p = os.path.join(OUT, p)
    if not os.path.abspath(p).startswith(os.path.abspath(OUT) + os.sep): raise ValueError(p)
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); d = get(u); open(p + '~', 'wb').write(d); os.rename(p + '~', p)
def plan(a):
    kind, i = a; d = json.loads(get('https://api.polyhaven.com/files/' + i))
    if kind == 'm': g = d['gltf']['1k']['gltf']; return [(f'm/{i}/{i}.gltf', g['url'])] + [(f'm/{i}/{k}', v['url']) for k, v in g['include'].items()] + [(f'm/{i}/{k}.png', v['1k']['png']['url']) for k, v in d.items() if isinstance(v, dict) and ('lpha' in k or k == 'opacity') and 'png' in v.get('1k', {})]
    if kind == 's': return [(f's/{i}.hdr', d['hdri']['2k']['hdr']['url'])]
    return [(f't/{i}_{n}.jpg', d[k]['1k']['jpg']['url']) for n, k in (('d', 'Diffuse'), ('n', 'nor_gl'), ('r', 'Rough')) if k in d]
if __name__ == '__main__':
    with cf.ThreadPoolExecutor(12) as p:
        jobs = sum(p.map(plan, [('m', i) for i in MODELS] + [('t', i) for i in TEX] + [('s', i) for i in SKY]), [])
        print(len(jobs)); list(p.map(lambda j: save(*j), jobs))
    print('done')
