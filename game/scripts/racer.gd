# 怪獸＋車子
class_name Racer extends Node3D

static var toy := preload("res://shaders/toy.gdshader")
static var glow := preload("res://shaders/glow.gdshader")
static var outline: ShaderMaterial
static var plain: ShaderMaterial
var kart := Node3D.new()
var body := Node3D.new()
var wheels: Array = []
var anim: Array = []
var seat := 0.0
var yaw := 0.0
var roll := 0.0
var size := 1.0
var hop := 0.0
var shell: MeshInstance3D

static func mesh(n: String) -> Mesh: return load("res://assets/mesh/%s.res" % n)

static func mat(o := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = toy
	for k in o: m.set_shader_parameter(k, o[k])
	return m

# 本體不投影，由外框投影，省繪製量
static func solid(n: String, m: Material = null) -> Node3D:
	if not outline: outline = ShaderMaterial.new(); outline.shader = preload("res://shaders/outline.gdshader"); plain = mat()
	var o := MeshInstance3D.new()
	o.mesh = mesh(n); o.material_override = m if m else plain
	if ResourceLoader.exists("res://assets/mesh/%s_hull.res" % n):
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var h := MeshInstance3D.new()
		h.mesh = mesh(n + "_hull"); h.material_override = outline; o.add_child(h)
	return o

func setup(m: Dictionary, car: Dictionary, paint = null, wheel := "plain", level := 1) -> Racer:
	var d := Game.data
	var color: String = paint.color if paint and paint.color else car.color if car.has("color") else m.kart
	var tone: Array = d.tones[color]
	var metal := 1.0 if paint and paint.get("metal", false) else 0.0
	kart.add_child(solid("car_" + car.id, mat({"paint": Color(tone[0]), "paint_dark": Color(tone[1]), "paint_light": Color(tone[2]), "metal": metal * .85, "rough": .3, "coat": .7})))
	for w in d.car[car.id].wheels:
		var piv := Node3D.new()
		var spin := Node3D.new()
		spin.add_child(solid("wheel_" + wheel))
		var h := MeshInstance3D.new(); h.mesh = mesh("wheel_hull"); h.material_override = outline; spin.add_child(h)
		(spin.get_child(0) as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		piv.position = Vector3(w[0], .46 * w[2], w[1]); piv.scale = Vector3.ONE * w[2]; piv.add_child(spin); kart.add_child(piv)
		wheels.append({"piv": piv, "spin": spin, "front": w[1] > 0, "size": w[2]})
	body.add_child(solid("mon_" + m.id))
	for a in d.mon[m.id]:
		var o := solid(a.mesh)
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
	size += (1 + minf(1, k.giant * 2) * .75 - size) * minf(1, dt * 9); scale = Vector3.ONE * size
	roll = fmod(roll + k.v * dt / .46, TAU * 60)
	for w in wheels:
		w.spin.rotation.x = roll / w.size
		if w.front: w.piv.rotation.y = -lean * .03
	var run := k.v / 33
	kart.position.y = absf(sin(t * 21 + k.i)) * .04 * run
	body.rotation.z = lean * .022; body.rotation.x = -.14 if k.boost > 0 else 0.0; body.position.y = seat + sin(t * 15 + k.i) * .035
	animate(t + k.i, minf(1.4, run))
	var on := k.shield > 0 or k.frozen > 0
	if on and not shell:
		shell = MeshInstance3D.new(); shell.mesh = mesh("shell"); shell.position.y = 1.2; shell.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var m := ShaderMaterial.new(); m.shader = preload("res://shaders/bubble.gdshader"); shell.material_override = m; add_child(shell)
	if shell:
		shell.visible = on; shell.scale = Vector3.ONE * 2.15 * (1 + sin(t * 8) * .03)
		shell.material_override.set_shader_parameter("color", Color("e4fbff") if k.frozen > 0 else Color("4fd6ff")); shell.material_override.set_shader_parameter("solid", .5 if k.frozen > 0 else .12)
	return p
