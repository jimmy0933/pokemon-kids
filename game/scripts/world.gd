# 賽道場景：天空、燈光、地形、道路、景物、天氣
class_name World extends Node3D

var track: Track
var env := Environment.new()
var sun := DirectionalLight3D.new()
var dome := MeshInstance3D.new()
var views: Array = []
var signs: Array = []
var stars: Array = []
var clouds: Node3D
var balloons: Array = []
var planets: Array = []
var pad_mat: StandardMaterial3D

static func shader(n: String, o := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/%s.gdshader" % n)
	for k in o: m.set_shader_parameter(k, o[k])
	return m
static func tex(n: String) -> Texture2D: return load("res://assets/tex/%s.webp" % n)

func add(m: Mesh, mt: Material, cast := false, at := Vector3.ZERO, parent: Node3D = self) -> MeshInstance3D:
	var o := MeshInstance3D.new(); o.mesh = m; o.material_override = mt; o.position = at
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if cast else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(o); return o

func place(o: Node3D, s: float, d := 0.0, y := 0.0) -> Node3D:
	var p := track.pos(s, d); o.position = Vector3(p.x, p.y + y, p.z); o.rotation.y = p.yaw(); add_child(o); return o

func setup(t: Track) -> World:
	track = t
	var pal: Dictionary = t.info.pal
	var th: Dictionary = t.info.theme
	var mode: int = th.get("mode", 0)
	var rng := RandomNumberGenerator.new(); rng.seed = 5
	var lk: Dictionary = LOOK[t.id]
	sky_light(lk, pal, mode, th)
	# 地面與道路
	var caustic := 1.0 if mode == 3 else 0.0
	var gt: Array = SURFACE.ground[t.id]; var rt: String = SURFACE.road[t.id]
	var gm := shader("ground", {"a": real("s_" + gt[0]), "an": real("s_%s_n" % gt[0]), "b": real("s_" + gt[1]), "r": real("s_" + gt[2]), "ta": Color(lk.a), "tb": Color(lk.b), "tr": Color(lk.r), "gain": lk.g, "caustic": caustic, "gloss": lk.get("gloss", 0.0)})
	var rm := shader("road", {"tex": real("s_" + rt), "nor": real("s_%s_n" % rt), "dirt": real("s_" + gt[1]), "tint": Color(lk.road), "dtint": Color(lk.b), "line": Color(lk.get("line", "#f4efe2")), "gain": lk.rg, "scale": lk.get("scale", .25), "paint": lk.get("paint", 1.0), "neon": lk.get("neon", 0.0), "wet": lk.get("wet", 0.0), "metal": lk.get("metal", 0.0), "gray": lk.get("gray", 0.0), "cover": lk.get("cover", .7), "caustic": caustic})
	var cm := shader("curb", {"a": Color(pal.curbA).lerp(Color("cfc9bd"), .35), "b": Color(pal.curbB).lerp(Color("7a4a40"), .25), "det": real("k_rock")})
	for i in 5: for j in 5: add(Racer.mesh("t_%s_g%d%d" % [t.id, i, j]), gm, true)
	for z in 8:
		add(Racer.mesh("t_%s_road%d" % [t.id, z]), rm)
		for s in ["L", "R"]: add(Racer.mesh("t_%s_curb%s%d" % [t.id, s, z]), cm); add(Racer.mesh("t_%s_side%s%d" % [t.id, s, z]), gm)
	if pal.water:
		var pm := PlaneMesh.new(); pm.size = Vector2(1400, 1400); add(pm, shader("water", {"color": Color(lk.get("water", pal.water)), "lava": float(th.get("lava", 0)), "det": real("k_coal")}), false, Vector3(0, th.waterY, 0))
	scatter(th)
	backdrop(th, rng)
	# 起點拱門與岔路牌
	var gate := Node3D.new(); gate.add_child(Racer.solid("gate")); place(gate, 0)
	for f in [1, -1]:
		var qm := QuadMesh.new(); qm.size = Vector2(19.6, 3.06); var b := add(qm, flat(tex("banner"), 1.15), f == 1, Vector3(0, 7.6, .3 * f), gate); b.rotation.y = 0.0 if f == 1 else PI
	var line := PlaneMesh.new(); line.size = Vector2(16, 3.2); var chk := Image.create(20, 4, false, Image.FORMAT_RGB8)
	for x in 20: for y in 4: chk.set_pixel(x, y, Color.WHITE if (x + y) % 2 else Color("2a2140"))
	var lm := flat(ImageTexture.create_from_image(chk), 1.0); lm.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST; var lo := MeshInstance3D.new(); lo.mesh = line; lo.material_override = lm; place(lo, 0, 0, .11)
	for f in t.forks:
		var sg := Racer.solid("pole"); var qm := QuadMesh.new(); qm.size = Vector2(3.6, 1.8); add(qm, flat(tex("arrow"), 1.1), false, Vector3(0, 2.9, -.02), sg).rotation.y = PI; place(sg, f.a - 1.5); signs.append([sg, f.a - 1.5])
	# 道具
	pad_mat = flat(tex("pad"), 1.25); var pad := PlaneMesh.new(); pad.size = Vector2(3.8, 4.6)
	for it in t.items:
		if it.type == "pad":
			var g := MeshInstance3D.new(); g.mesh = pad; g.material_override = pad_mat; g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; place(g, it.s, it.d, .13); g.rotation.y += PI; g.rotation.x = atan(t.at(it.s).slope); views.append(g)
		elif it.type == "star": views.append(place(Racer.solid("star", star_mat()), it.s, it.d, 1.35))
		else: views.append(place(Racer.solid("cone_" + t.id), it.s, it.d))
	return self

var star_m: ShaderMaterial
func star_mat() -> ShaderMaterial:
	if not star_m: star_m = Racer.mat({"metal": 0.0, "rough": .2, "tint": Color(1.25, 1.2, 1.1)})
	return star_m

func flat(t: Texture2D, e: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new(); m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.albedo_texture = t; m.albedo_color = Color(e, e, e); return m

# 每條賽道的光線與色調：a b r 是兩種地表與岩石的染色
const SURFACE := preload("res://scripts/surface.gd").DATA
const LOOK := {
	"meadow": {"a": "#c9e58a", "b": "#c6d98c", "r": "#cfc8ba", "g": 1.25, "road": "#ffffff", "rg": 1.15, "sun": "#fff0d2", "se": 2.5, "amb": 1.0, "haze": "#b9d2e6", "fog": [90, 420]},
	"jungle": {"a": "#c4e08c", "b": "#d8d08e", "r": "#c6d2a8", "g": 1.05, "road": "#e9e2cf", "rg": 1.1, "scale": .2, "paint": .35, "cover": 1.0, "sun": "#ffe9b8", "se": 2.2, "amb": .95, "haze": "#b7c9b4", "fog": [45, 300], "water": "#2a6a5c", "el": 38},
	"beach": {"a": "#fff0cf", "b": "#ffe6bd", "r": "#e8d8bc", "g": 1.55, "road": "#f2ece4", "rg": 1.0, "cover": 1.1, "sun": "#ffe8c0", "se": 2.5, "amb": 1.0, "haze": "#cfe2ea", "fog": [110, 480], "water": "#178a9c", "el": 40},
	"candy": {"a": "#ffd0e0", "b": "#ffc7d6", "r": "#ffb6cc", "g": 1.15, "gloss": .25, "road": "#b07048", "rg": .95, "scale": .2, "paint": .9, "cover": .6, "sun": "#ffdcc8", "se": 2.0, "amb": 1.1, "haze": "#f0c6d4", "fog": [80, 380], "water": "#d8668e", "el": 36},
	"desert": {"a": "#ffd0a4", "b": "#ffc892", "r": "#ffc7a0", "g": 1.35, "road": "#f6d4b0", "rg": 1.05, "paint": .7, "cover": .9, "sun": "#ffe0b0", "se": 2.9, "amb": .85, "haze": "#e4cfb4", "fog": [90, 430]},
	"reef": {"a": "#bfe4d8", "b": "#b8dcc8", "r": "#9cc8c0", "g": 1.2, "road": "#a8d4dc", "rg": 1.0, "scale": .2, "paint": .5, "cover": 1.1, "sun": "#c8fff0", "se": 1.9, "amb": 1.1, "haze": "#14688c", "fog": [14, 190], "el": 66},
	"volcano": {"a": "#b8a49a", "b": "#b09a90", "r": "#b8a49c", "g": 1.25, "road": "#d8d0cc", "rg": 1.35, "gray": .5, "cover": .9, "sun": "#ffc498", "se": 2.3, "amb": 1.0, "haze": "#7c5a54", "fog": [70, 400], "sky": "#ffb48e", "el": 30},
	"night": {"a": "#8ea488", "b": "#a8a0a8", "r": "#9890a0", "g": .8, "road": "#b8b8c8", "rg": 1.25, "wet": 1.0, "cover": .25, "line": "#ffe0a0", "sun": "#a8b8ff", "se": 1.1, "amb": 2.0, "haze": "#34324f", "fog": [50, 300], "sky": "#6a74b8", "el": 42},
	"snow": {"a": "#f0f6ff", "b": "#e8f0ff", "r": "#dce4f0", "g": 1.7, "gloss": .3, "road": "#d4e2f6", "rg": 2.1, "wet": .4, "cover": 1.3, "sun": "#ffe9d0", "se": 2.5, "amb": 2.2, "haze": "#86b4c8", "fog": [70, 380], "water": "#2c6a88", "el": 32},
	"space": {"a": "#c4c0d4", "b": "#c0bcd0", "r": "#c8c4da", "g": 1.7, "road": "#c0c8e4", "rg": 1.9, "gray": .9, "scale": .32, "paint": 1.0, "neon": 2.2, "metal": .25, "cover": .55, "line": "#50e0ff", "sun": "#fff6e8", "se": 3.0, "amb": 2.6, "haze": "#2a2650", "fog": [120, 420], "el": 28},
}
static func real(n: String) -> Texture2D: return load("res://assets/real/%s.webp" % n)

func sky_light(lk: Dictionary, pal: Dictionary, mode: int, th: Dictionary) -> void:
	var haze := Color(lk.haze)
	var sm := SphereMesh.new(); sm.radius = 620; sm.height = 1240; sm.radial_segments = 48; sm.rings = 24
	env.sky = Sky.new(); env.sky.radiance_size = Sky.RADIANCE_SIZE_128; env.background_mode = Environment.BG_SKY
	var az := 2.14 # 太陽方位，跟照片裡的太陽一致
	if SURFACE.sky.has(track.id):
		var p := PanoramaSkyMaterial.new(); p.panorama = real("sky_" + track.id); p.energy_multiplier = 1.0; env.sky.sky_material = p; az = (SURFACE.sky[track.id].u - .5) * TAU
		dome = add(sm, shader("sky", {"pano": p.panorama, "tint": Color(lk.get("sky", "#ffffff")), "haze": haze, "night": 1.0 if track.id == "night" else 0.0, "gain": 1.1}))
	else:
		var ps := ProceduralSkyMaterial.new(); ps.sky_top_color = Color(pal.skyTop).lerp(haze, .35); ps.sky_horizon_color = haze.lightened(.15); ps.ground_horizon_color = haze; ps.ground_bottom_color = haze.darkened(.5); ps.sun_angle_max = 8.0; env.sky.sky_material = ps
		dome = add(sm, shader("dome", {"top": Color(pal.skyTop).darkened(.35), "low": haze, "mode": float(mode), "moon": 0.0}))
	dome.material_override.render_priority = -100; dome.sorting_offset = -1000
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; env.ambient_light_sky_contribution = 1.0; env.ambient_light_energy = lk.amb; env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	if track.id == "volcano" or track.id == "night": env.ambient_light_sky_contribution = .55; env.ambient_light_color = haze.lightened(.35)
	env.fog_enabled = true; env.fog_mode = Environment.FOG_MODE_DEPTH; env.fog_light_color = haze; env.fog_sky_affect = 0.0; env.fog_density = 1.0; env.fog_depth_begin = lk.fog[0]; env.fog_depth_end = lk.fog[1]; env.fog_depth_curve = .8; env.fog_sun_scatter = .15
	env.tonemap_mode = Environment.TONE_MAPPER_ACES; env.tonemap_exposure = 1.0; env.tonemap_white = 6.0
	env.glow_enabled = true; env.glow_hdr_threshold = 1.1; env.glow_intensity = .55; env.glow_strength = 1.0; env.glow_bloom = .03; env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	env.adjustment_enabled = true; env.adjustment_saturation = 1.08; env.adjustment_contrast = 1.03
	var we := WorldEnvironment.new(); we.environment = env; add_child(we)
	var el := deg_to_rad(lk.get("el", 46)); sun.light_color = Color(lk.sun); sun.light_energy = lk.se; sun.shadow_enabled = true; sun.look_at_from_position(Vector3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)) * 60, Vector3.ZERO)
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS; sun.directional_shadow_max_distance = 110.0; sun.directional_shadow_split_1 = .2; sun.directional_shadow_fade_start = .8; sun.shadow_bias = .05; sun.shadow_normal_bias = 1.6; sun.shadow_blur = 1.4; add_child(sun)
	RenderingServer.global_shader_parameter_set("cloud_shade", .28 if mode < 2 else 0.0)

# 造型景物的表面質感：[細節貼圖, 大小, 凹凸, 明暗, 粗糙, 金屬, 亮漆, 去彩度, 透光]
const SKIN := {
	"mill": ["rock", .25, .8, .8, .85, 0, 0, .25, 0], "fence": ["bark", .7, .9, .9, .8, 0, 0, .2, 0], "ribs": ["rock", .5, 1, .9, .7, 0, 0, .3, 0], "longneck": ["scale", .35, 1.1, .6, .6, 0, .1, .35, 0], "bigShroom": ["leather", .4, .6, .6, .5, 0, .2, .3, .3], "nest": ["bark", .8, 1.2, 1, .9, 0, 0, .3, 0],
	"castle": ["sand", .5, 1.4, .9, .95, 0, 0, .15, 0], "umbrella": ["cloth", 1.2, .6, .5, .85, 0, 0, .1, .5], "star": ["leather", 1.2, 1.1, .9, .7, 0, 0, .2, 0], "cupcake": ["sugar", .6, .8, .6, .6, 0, .3, .05, .2], "iceTree": ["jelly", .25, .7, .5, .4, 0, .5, .05, .3], "lolly": ["jelly", .3, .3, .4, .12, 0, 1, 0, .5], "lolly2": ["jelly", .3, .3, .4, .12, 0, 1, 0, .5], "cane": ["jelly", .4, .2, .3, .15, 0, 1, 0, .2], "donut": ["jelly", .4, .4, .5, .25, 0, .8, .05, .1], "gumdrop": ["sugar", 1.2, 1.4, .8, .45, 0, .2, 0, .6], "cottonBush": ["fur", .5, 1.3, .8, .95, 0, 0, .05, .6],
	"stoneArch": ["rock", .22, 1.6, 1.3, .9, 0, 0, .2, 0], "tent": ["cloth", .8, .8, .7, .9, 0, 0, .25, .3], "column": ["rock", .3, 1.4, 1.2, .85, 0, 0, .35, 0], "kelp": ["leather", .6, .6, .8, .45, 0, .2, .2, .6], "coral": ["leather", .9, 1.5, 1, .7, 0, 0, .15, .3], "fanCoral": ["leather", .9, 1.3, 1, .7, 0, 0, .15, .5], "brain": ["scale", .5, 1.6, 1.1, .7, 0, 0, .2, 0], "anemone": ["jelly", .6, .6, .7, .35, 0, .4, .1, .7], "clam": ["rock", .6, 1.2, 1, .5, 0, .3, .2, 0],
	"deadTree": ["bark", .4, 1.5, 1.2, .95, 0, 0, .5, 0], "lavaRock": ["coal", .3, 1.7, 1.4, .9, 0, 0, .5, 0], "crystal": ["ice", .35, .8, .8, .08, .1, 1, 0, .6], "house": ["rock", .2, .8, .9, .85, 0, 0, .3, 0], "stall": ["bark", .5, .8, .8, .8, 0, 0, .2, .1], "igloo": ["sugar", .4, 1, .5, .7, 0, .1, .2, .1], "snowman": ["sugar", .5, 1, .5, .8, 0, 0, .1, .1], "iceRock": ["ice", .2, 1, .8, .06, .1, 1, .1, .5],
	"dome": ["jelly", .3, .2, .4, .3, .5, .5, .3, 0], "parkedRocket": ["jelly", .3, .2, .5, .25, .6, .6, .2, 0], "dish": ["jelly", .3, .2, .5, .35, .6, .2, .3, 0], "starCrystal": ["ice", .35, .8, .8, .08, .1, 1, 0, .6], "crater": ["rock", .3, 1.3, 1, .95, 0, 0, .7, 0], "alienPlant": ["leather", .7, .8, .8, .4, 0, .4, .1, .6],
	"arch": ["jelly", .3, .15, .25, .3, 0, .6, .08, .3], "post": ["rock", .8, .5, .7, .6, 0, 0, .2, 0], "isl": ["rock", .22, 1.6, 1.4, .9, 0, 0, .55, 0],
}
const PLANT := ["r_tree", "r_oak", "r_jungle", "r_blossom", "r_fira", "r_firb", "r_pine", "r_palm", "r_bush", "r_spurge", "r_grass", "r_dry", "r_rooibos", "r_gazania", "r_ursinia", "r_dandelion", "r_periwinkle", "r_fern", "r_weed", "r_pachira", "r_succulent"]
const LITTLE := ["r_grass", "r_dry", "r_rooibos", "r_gazania", "r_ursinia", "r_dandelion", "r_periwinkle", "r_fern", "r_weed", "r_succulent", "r_spurge", "r_shell"]

static func skin(n: String) -> ShaderMaterial:
	var k := n.trim_prefix("p_"); k = k.get_slice("_", 0) if not SKIN.has(k) else k; var s: Array = SKIN.get(k, ["rock", .4, .8, .8, .7, 0, 0, .25, 0])
	return shader("prop", {"det": real("k_" + s[0]), "dscale": s[1], "bump": s[2], "stain": s[3], "rough": s[4], "metal": s[5], "coat": s[6], "gray": s[7], "trans": s[8]})

func scan(n: String) -> ShaderMaterial:
	var b := n.rstrip("_0123456789") if not n.begins_with("r_moon") else n; var id := track.id
	var cold := 1.0 if id == "snow" else 0.0
	if b in PLANT:
		return shader("plant", {"tex": real(b), "sway": track.info.sway.get(n, 0.0), "snow": cold * .9, "small": 1.0 if b in LITTLE else 0.0, "blossom": .95 if b == "r_blossom" else 0.0, "bloom": Color("f59ac0"), "gain": {"r_grass": 1.5, "r_dry": .95, "r_fira": 1.4, "r_firb": 1.4, "r_pine": 1.5, "r_bush": 1.15}.get(b, 1.25), "tint": Color({"night": "#a8b0c8", "volcano": "#c0a090"}.get(id, "#ffffff"))})
	var dark: bool = id == "volcano"
	return shader("rock", {"tex": real(b), "nor": real(b + "_n"), "snow": cold, "gray": .75 if dark else .5 if id in ["space", "snow"] else .0, "tint": Color({"volcano": "#7a6a68", "reef": "#8cc0b8", "space": "#b8b4cc", "desert": "#ffdcc0"}.get(id, "#ffffff")) if b != "r_lamp" else Color.WHITE, "lamp": 1.0 if b == "r_lamp" else 0.0, "night": 1.0, "rough": .35 if b in ["r_lamp", "r_shell"] else .88})

# 景物分區擺放，看不到的不畫；小東西遠了就不畫
func scatter(_th: Dictionary) -> void:
	var mats := {}
	for e in track.info.place:
		var n: String = e[0]; var a := PackedFloat32Array(e[1]); var c := a.size() / 8
		var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = Racer.mesh(n); mm.instance_count = c
		var b := PackedFloat32Array(); b.resize(c * 16)
		for i in c:
			var o := i * 8; var q := i * 16; var s := sin(a[o + 3]); var k := cos(a[o + 3])
			b[q] = k * a[o + 4]; b[q + 2] = s * a[o + 6]; b[q + 3] = a[o]; b[q + 5] = a[o + 5]; b[q + 7] = a[o + 1]; b[q + 8] = -s * a[o + 4]; b[q + 10] = k * a[o + 6]; b[q + 11] = a[o + 2]; b[q + 12] = a[o + 7]
		mm.buffer = b
		if not mats.has(n):
			mats[n] = scan(n) if n.begins_with("r_") else skin(n)
			if not n.begins_with("r_"): mats[n].set_shader_parameter("sway", track.info.sway.get(n, 0.0))
		var o := MultiMeshInstance3D.new(); o.multimesh = mm; o.material_override = mats[n]; add_child(o)
		if n.begins_with("r_") and mats[n].shader.resource_path.ends_with("rock.gdshader"): o.lod_bias = 6.0 # 大岩石太早簡化會碎掉
		var base := n.rstrip("_0123456789"); var little: bool = base in LITTLE; var small: bool = little or n in ["p_gumdrop", "p_anemone", "p_star", "p_alienPlant", "r_bush", "r_crate", "r_barrel"] or n.begins_with("p_post")
		if little: grass.append(mm)
		if small: o.visibility_range_end = 95.0 if little else 160.0; o.visibility_range_end_margin = 10.0
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if little else GeometryInstance3D.SHADOW_CASTING_SETTING_ON

var grass: Array[MultiMesh] = []
var thinned := false
func thin() -> void: # 手機吃力時，草少畫一半
	thinned = true
	for m in grass: m.visible_instance_count = m.instance_count / 2

func swarm(m: Mesh, mt: Material, count: int) -> MultiMesh:
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = m; mm.instance_count = count
	var o := MultiMeshInstance3D.new(); o.multimesh = mm; o.material_override = mt; o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; o.custom_aabb = AABB(Vector3.ONE * -900, Vector3.ONE * 1800); add_child(o); return mm

func backdrop(th: Dictionary, rng: RandomNumberGenerator) -> void:
	if track.id == "volcano": add(Racer.mesh("volcano"), Racer.mat({"rough": .8}), false, Vector3(0, -6, 0)).scale = Vector3.ONE * .95
	if th.has("rainbow"): var q := QuadMesh.new(); q.size = Vector2(360, 180); add(q, shader("rainbow"), false, Vector3(60, 74, -330))
	var cl = null # 照片天空已有雲
	if cl:
		clouds = Node3D.new(); add_child(clouds); var mm := swarm(Racer.mesh("cloud"), shader("cloud" if cl[3] > .9 else "cloud_soft", {"low": Color(cl[0]).lerp(Color(track.info.pal.skyTop), .15), "high": Color(cl[1]), "alpha": cl[3]}), 26)
		for i in 26:
			var a := rng.randf() * TAU
			var r := 190 + rng.randf() * 260
			var s := 1.5 + rng.randf() * 2.4
			mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, rng.randf() * 6).scaled(Vector3(s * 1.3, s, s)), Vector3(sin(a) * r, 66 + rng.randf() * 75, cos(a) * r)))
		get_child(get_child_count() - 1).reparent(clouds)
	if th.balloons: for i in 6: balloons.append(add(Racer.mesh("balloon_%d" % (i % 4)), Racer.mat({"rough": .5}), false))
	if th.has("planets"):
		for p in [[-230, 150, -260, 46], [260, 190, -120, 26], [120, 120, 300, 34], [-280, 90, 170, 18]]:
			var o := add(Racer.mesh("planet_%d" % planets.size()), shader("planet"), false, Vector3(p[0], p[1], p[2])); o.scale = Vector3.ONE * p[3]; o.rotation.z = .35; planets.append(o)
	if th.has("fauna"):
		var k: String = th.fauna[0]
		var f := PackedFloat32Array(track.info.fauna)
		var mm := swarm(Racer.mesh("f_" + k), shader("fauna", {"flap": {"butterfly": 13.0, "bird": 5.0, "ptero": 5.0, "macaron": 7.0}.get(k, 0.0), "slow": .12 if k == "skyLantern" else 1.0, "fish": 1.0 if k == "fish" else 0.0, "tilt": .15 if k == "saucer" else 0.0}), f.size() / 7)
		for i in mm.instance_count: mm.set_instance_transform(i, Transform3D(Basis(), Vector3(f[i * 7], f[i * 7 + 1], f[i * 7 + 2]))); mm.set_instance_custom_data(i, Color(f[i * 7 + 3], f[i * 7 + 4], f[i * 7 + 5], f[i * 7 + 6]))
	var w: Array = th.weather
	var wm := swarm(QuadMesh.new(), shader("weather", {"color": Color(w[0]), "size": w[1], "fall": w[2]}), int(w[3]))
	for i in wm.instance_count: wm.set_instance_transform(i, Transform3D()); wm.set_instance_custom_data(i, Color(rng.randf(), rng.randf(), rng.randf(), rng.randf()))

func update(t: float, cam: Camera3D, race: Race) -> void:
	dome.position = cam.position
	if clouds: clouds.rotation.y = t * .004
	for i in balloons.size(): var a := i / 6.0 * TAU + .4; var r := 60 + (i % 3) * 55; balloons[i].position = Vector3(sin(a) * r, 40 + (i % 3) * 12 + sin(t * .5 + i) * 2.5, cos(a) * r)
	for p in planets: p.rotation.y = t * .03
	pad_mat.uv1_offset.y = fmod(t * 1.6, 1.0)
	for s in signs: s[0].visible = not race or track.delta(s[1], race.player.prog) > 1 # 經過後隱藏，不擋鏡頭
	if race:
		for it in race.items:
			if it.type == "pad": continue
			var v: Node3D = views[it.i]
			v.visible = it.off <= race.time
			if it.type == "star": v.rotation.y = t * 2.6 + it.i * .3
