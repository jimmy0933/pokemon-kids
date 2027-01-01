# 怪獸＋車子
class_name Racer extends Node3D

static var toy := preload("res://shaders/toy.gdshader")
static var glow := preload("res://shaders/glow.gdshader")
static var plain: ShaderMaterial
var kart := Node3D.new()
var body := Node3D.new()
var wheels: Array = []
var anim: Array = []
var seat := 0.0
var yaw := 0.0
var roll := 0.0
const SIZE := .54 # 比賽時的體型，小一點才看得到風景
var size := 1.0
var hop := 0.0
var shell: MeshInstance3D
var jets: Array[MeshInstance3D] = []
var jet_mat: ShaderMaterial
var jet := 0.0
var lamp: OmniLight3D

static func mesh(n: String) -> Mesh: return load("res://assets/mesh/%s.res" % n)

static func mat(o := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = toy
	for k in o: m.set_shader_parameter(k, o[k])
	return m

static func real(n: String) -> Texture2D: return load("res://assets/real/k_%s.webp" % n)

# 有簡化外形的就用它投影，省繪製量
static func solid(n: String, m: Material = null) -> Node3D:
	if not plain: plain = mat()
	var o := MeshInstance3D.new()
	o.mesh = mesh(n); o.material_override = m if m else plain
	if ResourceLoader.exists("res://assets/mesh/%s_hull.res" % n): shade(o, n + "_hull")
	return o

static func shade(o: MeshInstance3D, n: String) -> void:
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var h := MeshInstance3D.new(); h.mesh = mesh(n); h.material_override = plain; h.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY; o.add_child(h)

# 每隻怪獸的皮膚
const SKIN := {
	"dino": {"det": "scale", "dscale": 1.5, "bump": 1.0, "stain": .8, "rough": .5, "coat": .25, "soft": .1, "gray": .28},
	"ember": {"det": "coal", "dscale": .9, "bump": 1.3, "stain": 1.1, "rough": .85, "soft": 0.0, "lava": 1.0, "gray": .35},
	"bubble": {"det": "jelly", "dscale": .8, "bump": .35, "stain": .35, "rough": .12, "coat": 1.0, "soft": .8, "jelly": 1.0, "gray": .05},
	"pod": {"det": "plant", "dscale": .8, "bump": .9, "stain": .8, "rough": .55, "coat": .15, "soft": .4, "gray": .22},
	"storm": {"det": "fur", "dscale": 1.2, "bump": .8, "stain": .9, "rough": .95, "soft": .2, "gray": .2, "len": .13},
	"pop": {"det": "ice", "dscale": .8, "bump": .8, "stain": .6, "rough": .1, "coat": 1.0, "soft": .7, "jelly": .5, "gray": .1},
	"boulder": {"det": "rock", "dscale": .8, "bump": 1.5, "stain": 1.1, "rough": .92, "soft": 0.0, "moss": 1.0, "gray": .3},
	"whirl": {"det": "feather", "dscale": 1.0, "bump": .9, "stain": .8, "rough": .8, "soft": .3, "gray": .15},
	"moon": {"det": "fur", "dscale": 1.2, "bump": .8, "stain": .9, "rough": .95, "soft": .2, "gray": .12, "len": .075},
}
const FUR_LAYERS := 12
static var creature := preload("res://shaders/creature.gdshader")
static func skin(id: String) -> ShaderMaterial:
	var m := ShaderMaterial.new(); m.shader = creature; var s: Dictionary = SKIN[id]
	for k in s: if k != "len": m.set_shader_parameter(k, real(s[k]) if k == "det" else s[k])
	return m

static func fur(id: String) -> MultiMeshInstance3D:
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = mesh("mon_%s_fur" % id); mm.instance_count = FUR_LAYERS
	for i in FUR_LAYERS: mm.set_instance_transform(i, Transform3D()); mm.set_instance_custom_data(i, Color((i + 1.0) / FUR_LAYERS, 0, 0))
	var o := MultiMeshInstance3D.new(); o.multimesh = mm; o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; o.visibility_range_end = 60.0
	var m := ShaderMaterial.new(); m.shader = preload("res://shaders/fur.gdshader"); m.set_shader_parameter("len", SKIN[id].len); o.material_override = m
	return o

static func paint_mat(o := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new(); m.shader = preload("res://shaders/car.gdshader"); m.set_shader_parameter("det", real("leather"))
	for k in o: m.set_shader_parameter(k, o[k])
	return m

func setup(m: Dictionary, car: Dictionary, paint = null, wheel := "plain", level := 1) -> Racer:
	var d := Game.data
	var color: String = paint.color if paint and paint.color else car.color if car.has("color") else m.kart
	var tone: Array = d.tones[color]
	var metal := 1.0 if paint and paint.get("metal", false) else 0.0
	kart.add_child(solid("car_" + car.id, paint_mat({"paint": Color(tone[0]), "paint_dark": Color(tone[1]), "paint_light": Color(tone[2]), "metal": metal})))
	var rubber := paint_mat({"tyre": 1.0})
	for w in d.car[car.id].wheels:
		var piv := Node3D.new()
		var spin := Node3D.new()
		var tyre := solid("wheel_" + wheel, rubber); shade(tyre, "wheel_hull"); spin.add_child(tyre)
		piv.position = Vector3(w[0], .46 * w[2], w[1]); piv.scale = Vector3.ONE * w[2]; piv.add_child(spin); kart.add_child(piv)
		wheels.append({"piv": piv, "spin": spin, "front": w[1] > 0, "size": w[2]})
	var hide := skin(m.id); body.add_child(solid("mon_" + m.id, hide))
	if SKIN[m.id].has("len"): body.add_child(fur(m.id))
	for a in d.mon[m.id]:
		var o := solid(a.mesh, hide)
		o.position = Vector3(a.p[0], a.p[1], a.p[2]); body.add_child(o); anim.append([o, a.kind, a.sign])
	if level > 1: # 2 級披風，3 級光翼與光環
		var c := solid("cape_" + m.id); c.position = Vector3(0, 1.12, -.86); body.add_child(c); anim.append([c, "cape", 0])
		body.add_child(solid("collar", mat({"metal": .8})))
	if level > 2:
		var g := ShaderMaterial.new(); g.shader = glow; g.set_shader_parameter("color", Color(m.color).lerp(Color.WHITE, .06))
		for s in [-1, 1]:
			var w := solid("wing_l" if s < 0 else "wing_r", g); w.position = Vector3(s * .5, 1, -.72); body.add_child(w); anim.append([w, "wing", s])
		var h := solid("halo", g); h.rotation.x = 1.57; h.position.y = .25; body.add_child(h); anim.append([h, "halo", 0])
	var st: Array = d.car[car.id].seat
	seat = st[0]; body.position = Vector3(0, seat, st[1]); body.scale = Vector3.ONE * 1.08
	add_child(kart); add_child(body)
	jet_mat = ShaderMaterial.new(); jet_mat.shader = preload("res://shaders/jet.gdshader")
	for s in [-1, 1]:
		var j := MeshInstance3D.new(); var c := CylinderMesh.new(); c.top_radius = .27; c.bottom_radius = .5; c.height = 1; c.radial_segments = 14; c.rings = 6; c.cap_top = false; c.cap_bottom = false
		j.mesh = c; j.material_override = jet_mat; j.rotation.x = PI / 2; j.position = Vector3(s * .42, .58, -2.35); j.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; j.visible = false; j.custom_aabb = AABB(Vector3(-1, -4, -1), Vector3(2, 5, 2)); kart.add_child(j); jets.append(j)
	return self

func animate(t: float, k: float) -> void:
	for a in anim:
		var o: Node3D = a[0]
		var s: float = a[2]
		match a[1]:
			"flame": o.scale = Vector3(1 + sin(t * 17) * .07, 1 + sin(t * 13) * .13 * k, 1); o.rotation.x = -.25 * k
			"jelly": var q := sin(t * 6) * .05; o.scale = Vector3(1 + q, 1 - q * 1.4, 1 + q)
			"sway": o.rotation.z = sin(t * 4) * .16; o.rotation.x = -.18 * k
			"ear": o.rotation.z = -s * (.35 + sin(t * 9) * .12)
			"cape": o.rotation.x = .28 + k * .45 + sin(t * 11) * .09 * (.4 + k)
			"wing": o.rotation.y = s * (.35 + sin(t * (5 + k * 5)) * .32)
			"halo": o.position.y = .3 + sin(t * 2.2) * .12; o.scale = Vector3.ONE * (1.1 + sin(t * 4) * .05)
			"tail": o.rotation.y = sin(t * 5) * .32; o.rotation.x = sin(t * 7) * .06
			"spin": o.rotation.z = fmod(t * (3 + k * 8), TAU)

func drive(k: Race.Kart, track: Track, t: float, dt: float) -> Track.At:
	var p := track.pos(k.prog, k.d)
	position = Vector3(p.x, p.y + k.y, p.z)
	var lean := clampf(k.lean, -16, 16)
	yaw += (-lean * .021 - yaw) * minf(1, dt * 10)
	rotation = Vector3(-atan(p.slope), p.yaw() + yaw + (k.spin / .8 * TAU if k.spin > 0 else 0.0), 0)
	size += (1 + minf(1, k.giant * 2) * .75 - size) * minf(1, dt * 9); scale = Vector3.ONE * size * SIZE
	roll = fmod(roll + k.v * dt / .46 / SIZE, TAU * 60)
	for w in wheels:
		w.spin.rotation.x = roll / w.size
		if w.front: w.piv.rotation.y = -lean * .03
	var run := k.v / 33
	kart.position.y = absf(sin(t * 21 + k.i)) * .04 * run
	body.rotation.z = lean * .022; body.rotation.x = -.14 if k.boost > 0 else 0.0; body.position.y = seat + sin(t * 15 + k.i) * .035
	animate(t + k.i, minf(1.4, run))
	jet = move_toward(jet, (3.8 if k.special == "dash" else 3.0) if k.boost > 0 else 0.0, dt * 14)
	jet_mat.set_shader_parameter("power", jet); for j in jets: j.visible = jet > .05
	if k.player: # 只有自己的車照亮地面，省效能
		if not lamp: lamp = OmniLight3D.new(); lamp.position = Vector3(0, .9, -3); lamp.light_color = Color("ff9a3c"); lamp.omni_range = 7; lamp.shadow_enabled = false; add_child(lamp)
		lamp.visible = jet > .05; lamp.light_energy = jet * (1.5 + randf() * .5)
	var on := k.shield > 0 or k.frozen > 0
	if on and not shell:
		shell = MeshInstance3D.new(); shell.mesh = mesh("shell"); shell.position.y = 1.2; shell.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var m := ShaderMaterial.new(); m.shader = preload("res://shaders/bubble.gdshader"); shell.material_override = m; add_child(shell)
	if shell:
		shell.visible = on; shell.scale = Vector3.ONE * 2.15 * (1 + sin(t * 8) * .03)
		shell.material_override.set_shader_parameter("color", Color("e4fbff") if k.frozen > 0 else Color("4fd6ff")); shell.material_override.set_shader_parameter("solid", .5 if k.frozen > 0 else .12)
	return p
