# 賽道場景：天空、燈光、地形、道路、景物、天氣
class_name World extends Node3D

const SUN := Vector3(38, 66, 24)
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
	# 天空與燈光
	var ps := ProceduralSkyMaterial.new()
	ps.sky_top_color = Color(pal.skyTop); ps.sky_horizon_color = Color(pal.skyLow); ps.ground_horizon_color = Color(pal.skyLow).lerp(Color(pal.ground2), .5); ps.ground_bottom_color = Color(pal.ground2); ps.sun_angle_max = 12.0
	env.sky = Sky.new(); env.sky.sky_material = ps; env.sky.radiance_size = Sky.RADIANCE_SIZE_128; env.background_mode = Environment.BG_SKY
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; env.ambient_light_energy = 0.0; env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.fog_enabled = true; env.fog_mode = Environment.FOG_MODE_DEPTH; env.fog_light_color = Color(pal.fog); env.fog_sky_affect = 0.0; env.fog_density = 1.0
	var fog: Array = th.get("fog", [80, 330]); env.fog_depth_begin = fog[0]; env.fog_depth_end = fog[1]; env.fog_depth_curve = 1.0
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.glow_enabled = true; env.glow_hdr_threshold = .95; env.glow_intensity = .7; env.glow_strength = 1.05; env.glow_bloom = .02; env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	env.adjustment_enabled = true; env.adjustment_saturation = 1.12; env.adjustment_contrast = 1.04
	var we := WorldEnvironment.new(); we.environment = env; add_child(we)
	sun.light_color = Color(pal.sun); sun.light_energy = th.get("sun", 2.15) / 2.6; sun.shadow_enabled = true; sun.look_at_from_position(SUN, Vector3.ZERO)
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS; sun.directional_shadow_max_distance = 95.0; sun.directional_shadow_split_1 = .24; sun.directional_shadow_fade_start = .8; sun.shadow_bias = .04; sun.shadow_normal_bias = 1.4; sun.shadow_blur = 1.3; add_child(sun)
	RenderingServer.global_shader_parameter_set("hemi_sky", Color(pal.hemi)); RenderingServer.global_shader_parameter_set("hemi_ground", Color(pal.hemiG)); RenderingServer.global_shader_parameter_set("hemi_power", th.hemi / 2.75); RenderingServer.global_shader_parameter_set("cloud_shade", .2 if mode < 2 else 0.0)
	var sm := SphereMesh.new(); sm.radius = 620; sm.height = 1240; sm.radial_segments = 48; sm.rings = 24
	dome = add(sm, shader("dome", {"top": Color(pal.skyTop), "low": Color(pal.skyLow), "mode": float(mode), "moon": float(th.get("moon", 0))})); dome.material_override.render_priority = -100; dome.sorting_offset = -1000
	# 地面與道路
	var caustic := 1.0 if mode == 3 else 0.0
	var gm := shader("ground", {"tex": tex("ground_" + th.ground), "nor": tex("ground_%s_n" % th.ground), "caustic": caustic, "gloss": 1.0 if th.ground in ["tile", "snow"] else 0.0})
	var rm := shader("road", {"tex": tex("road_" + t.id), "nor": tex("road_%s_n" % t.id), "wet": 1.0 if th.road == "wet" else .75 if th.has("gloss") else .12, "caustic": caustic})
	var cm := shader("curb", {"a": Color(pal.curbA), "b": Color(pal.curbB)})
	for i in 5: for j in 5: add(Racer.mesh("t_%s_g%d%d" % [t.id, i, j]), gm)
	for z in 8:
		add(Racer.mesh("t_%s_road%d" % [t.id, z]), rm)
		for s in ["L", "R"]: add(Racer.mesh("t_%s_curb%s%d" % [t.id, s, z]), cm); add(Racer.mesh("t_%s_side%s%d" % [t.id, s, z]), gm)
	if pal.water:
		var pm := PlaneMesh.new(); pm.size = Vector2(1400, 1400); add(pm, shader("water", {"color": Color(pal.water), "lava": float(th.get("lava", 0))}), false, Vector3(0, th.waterY, 0))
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

# 景物分區擺放，看不到的不畫；小東西遠了就不畫
func scatter(th: Dictionary) -> void:
	var mats := {}
	for e in track.info.place:
		var n: String = e[0]
		var a := PackedFloat32Array(e[1])
		var c := a.size() / 8
		var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = Racer.mesh(n); mm.instance_count = c
		var b := PackedFloat32Array(); b.resize(c * 16)
		for i in c:
			var o := i * 8
			var q := i * 16
			var s := sin(a[o + 3])
			var k := cos(a[o + 3])
			b[q] = k * a[o + 4]; b[q + 2] = s * a[o + 6]; b[q + 3] = a[o]; b[q + 5] = a[o + 5]; b[q + 7] = a[o + 1]; b[q + 8] = -s * a[o + 4]; b[q + 10] = k * a[o + 6]; b[q + 11] = a[o + 2]; b[q + 12] = a[o + 7]
		mm.buffer = b
		if not mats.has(n): mats[n] = shader("prop", {"sway": track.info.sway.get(n, 0.0), "shine": .6 if th.get("mode", 0) >= 2 or n in ["p_crystal", "p_iceRock", "p_lolly", "p_lolly2", "p_gumdrop", "p_donut"] else .25})
		var o := MultiMeshInstance3D.new(); o.multimesh = mm; o.material_override = mats[n]; add_child(o)
		var small: bool = n in ["p_grass", "p_reed", "p_dryBush", "p_gumdrop", "p_anemone", "p_flowers", "p_fern", "p_shell", "p_star", "p_crate", "p_alienPlant"] or n.begins_with("p_post")
		if small: o.visibility_range_end = 150.0; o.visibility_range_end_margin = 20.0
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if n in ["p_grass", "p_reed", "p_dryBush", "p_flowers"] else GeometryInstance3D.SHADOW_CASTING_SETTING_ON

func swarm(m: Mesh, mt: Material, count: int) -> MultiMesh:
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = m; mm.instance_count = count
	var o := MultiMeshInstance3D.new(); o.multimesh = mm; o.material_override = mt; o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; o.custom_aabb = AABB(Vector3.ONE * -900, Vector3.ONE * 1800); add_child(o); return mm

func backdrop(th: Dictionary, rng: RandomNumberGenerator) -> void:
	if track.id == "volcano": add(Racer.mesh("volcano"), Racer.mat({"rough": .8}), false, Vector3(0, -6, 0)).scale = Vector3.ONE * .95
	if th.has("rainbow"): var q := QuadMesh.new(); q.size = Vector2(360, 180); add(q, shader("rainbow"), false, Vector3(60, 74, -330))
	var cl = th.get("cloud", ["#c3d9f2", "#ffffff", "", .96])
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
