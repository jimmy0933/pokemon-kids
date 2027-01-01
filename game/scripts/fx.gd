# 粒子：柔光、煙塵、拖尾火花、火焰、衝擊波、星芒
class_name Fx extends MultiMeshInstance3D
const N := 720
const S := 17
enum {GLOW, SMOKE, SPARK, FIRE, RING, STAR}
var p := PackedFloat32Array() # x y z vx vy vz 大小 剩餘 總長 重力 變大 r g b 種類 亂數 透明度
var next := 0
var buf := PackedFloat32Array()
static var cols := {}

func _init() -> void:
	p.resize(N * S); buf.resize(N * 20)
	multimesh = MultiMesh.new(); multimesh.transform_format = MultiMesh.TRANSFORM_3D; multimesh.use_colors = true; multimesh.use_custom_data = true; multimesh.mesh = QuadMesh.new(); multimesh.instance_count = N; multimesh.visible_instance_count = 0
	var m := ShaderMaterial.new(); m.shader = preload("res://shaders/puff.gdshader"); material_override = m; m.render_priority = 5
	cast_shadow = SHADOW_CASTING_SETTING_OFF; custom_aabb = AABB(Vector3.ONE * -900, Vector3.ONE * 1800)

func puff(at: Vector3, v: Vector3, size: float, life: float, color: String, grav := 0.0, grow := 0.0, kind := GLOW, alpha := 1.0) -> void:
	if not cols.has(color): cols[color] = Color(color).srgb_to_linear()
	var c: Color = cols[color]
	var i := next * S
	next = (next + 1) % N
	p[i] = at.x; p[i + 1] = at.y; p[i + 2] = at.z; p[i + 3] = v.x; p[i + 4] = v.y; p[i + 5] = v.z; p[i + 6] = size; p[i + 7] = life; p[i + 8] = life; p[i + 9] = grav; p[i + 10] = grow; p[i + 11] = c.r; p[i + 12] = c.g; p[i + 13] = c.b; p[i + 14] = kind; p[i + 15] = randf(); p[i + 16] = alpha

func burst(at: Vector3, n: int, colors: Array, sp := 6.0, size := .5, grav := 12.0, kind := GLOW, drift := Vector3.ZERO) -> void:
	for i in n:
		var a := randf() * TAU
		var u := randf()
		puff(at + Vector3.UP * .6, Vector3(cos(a) * sp * u, sp * (.4 + randf() * .7), sin(a) * sp * u) + drift, size * (.6 + randf() * .7), .5 + randf() * .5, colors[i % colors.size()], grav, 0.0, kind)

# 一圈煙塵往外推
func dust(at: Vector3, n: int, color: String, sp: float, size: float, drift := Vector3.ZERO) -> void:
	for i in n: var a := i * TAU / n + randf() * .4; puff(at + Vector3(cos(a) * .5, .25, sin(a) * .5), Vector3(cos(a) * sp, .8 + randf(), sin(a) * sp) + drift, size * (.7 + randf() * .6), .5 + randf() * .35, color, -.5, size * 1.8, SMOKE)

func ring(at: Vector3, color: String, size: float, life := .45, drift := Vector3.ZERO) -> void: puff(at + Vector3.UP * .35, drift, .4, life, color, 0, size / life, RING)

func step(dt: float) -> void:
	var n := 0
	for k in N:
		var i := k * S
		if p[i + 7] <= 0: continue
		p[i + 7] -= dt; p[i + 4] -= p[i + 9] * dt; p[i] += p[i + 3] * dt; p[i + 1] += p[i + 4] * dt; p[i + 2] += p[i + 5] * dt; p[i + 6] = maxf(0, p[i + 6] + p[i + 10] * dt)
		if p[i + 7] <= 0: continue
		var o := n * 20
		var s := p[i + 6]; var left := p[i + 7] / p[i + 8]
		buf[o] = s; buf[o + 1] = 0; buf[o + 3] = p[i]; buf[o + 5] = s; buf[o + 7] = p[i + 1]; buf[o + 9] = 0; buf[o + 10] = s; buf[o + 11] = p[i + 2]
		if p[i + 14] == SPARK: buf[o] = s * .3; buf[o + 1] = p[i + 3] * .05; buf[o + 5] = p[i + 4] * .05 + .01; buf[o + 9] = p[i + 5] * .05 # 沿著飛行方向拉長
		buf[o + 12] = p[i + 11]; buf[o + 13] = p[i + 12]; buf[o + 14] = p[i + 13]; buf[o + 15] = minf(1, left * 1.6) * p[i + 16]
		buf[o + 16] = p[i + 14]; buf[o + 17] = 1 - left; buf[o + 18] = p[i + 15]; n += 1
	multimesh.buffer = buf; multimesh.visible_instance_count = n
