# 賽道路線（由 tools/bake 事先算好）。位置用 s（沿賽道距離）與 d（離中線，右為正）表示。
class_name Track extends RefCounted

const HALF := 8.0
var id: String
var info: Dictionary
var laps: int
var length: float
var step: float
var count: int
var data: PackedFloat32Array # x y z tx tz 曲率 坡度
var forks: Array = []
var items: Array = []

class At:
	var x: float; var y: float; var z: float; var tx: float; var tz: float; var k: float; var slope: float
	func vec() -> Vector3: return Vector3(x, y, z)
	func yaw() -> float: return atan2(tx, tz)

static func open(track_id: String) -> Track:
	var t := Track.new()
	t.info = JSON.parse_string(FileAccess.get_file_as_string("res://assets/track_%s.json" % track_id))
	t.id = track_id; t.laps = int(t.info.laps); t.length = t.info.L; t.step = t.info.ds
	t.data = PackedFloat32Array(t.info.S); t.count = t.data.size() / 7
	t.forks = t.info.forks
	for i in t.info.items: t.items.append({"type": i[0], "s": i[1], "d": i[2]})
	return t

func wrap(s: float) -> float: return fposmod(s, length)

func delta(a: float, b: float) -> float:
	var v := fposmod(a - b, length)
	return v - length if v > length * .5 else v

func at(s: float) -> At:
	var f := fposmod(s, length) / step
	var i := int(f)
	var t := f - i
	var a := (i % count) * 7
	var b := ((i + 1) % count) * 7
	var o := At.new()
	o.x = lerpf(data[a], data[b], t); o.y = lerpf(data[a + 1], data[b + 1], t); o.z = lerpf(data[a + 2], data[b + 2], t)
	o.tx = lerpf(data[a + 3], data[b + 3], t); o.tz = lerpf(data[a + 4], data[b + 4], t)
	o.k = lerpf(data[a + 5], data[b + 5], t); o.slope = lerpf(data[a + 6], data[b + 6], t)
	return o

func pos(s: float, d: float) -> At:
	var p := at(s)
	p.x -= p.tz * d; p.z += p.tx * d
	return p

# 只取曲率與坡度，比賽計算每步都要用
func bend(s: float) -> Vector2:
	var f := fposmod(s, length) / step
	var i := int(f)
	var a := (i % count) * 7
	var b := ((i + 1) % count) * 7
	return Vector2(lerpf(data[a + 5], data[b + 5], f - i), lerpf(data[a + 6], data[b + 6], f - i))
