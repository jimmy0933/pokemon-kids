# 比賽規則與電腦對手，不依賴畫面。畫面從 events 讀取發生的事。
class_name Race extends RefCounted

const BASE := 33.0
const STEER := 15.0
const CELL := 20.0 # 道具依距離分格，只檢查附近的

class Kart:
	var i: int; var id: String; var special: String; var player := false
	var prog := 0.0; var d := 0.0; var v := 0.0; var dv := 0.0; var y := 0.0; var vy := 0.0; var lean := 0.0
	var steer := 0.0; var target := 0.0; var think := 0.0; var charge := 0.0; var stars := 0; var place := 0; var lap := 0
	var boost := 0.0; var boost_mul := 1.0; var shield := 0.0; var giant := 0.0; var fly := 0.0; var magnet := 0.0
	var slow := 0.0; var spin := 0.0; var frozen := 0.0; var skill := 1.0; var gap := 0.0

class Item:
	var type: String; var s: float; var d: float; var off := 0.0; var i: int

class Bean:
	var s: float; var d: float; var ttl := 12.0; var by: int

var track: Track
var easy: bool
var laps: int
var rng := RandomNumberGenerator.new()
var time := 0.0
var events: Array = []
var beans: Array[Bean] = []
var karts: Array[Kart] = []
var items: Array[Item] = []
var cells: Array = []
var player: Kart
var done := false
var finished := 0
var last_bump := -9.0

func _init(t: Track, racers: Array, is_easy: bool, seed_value := -1) -> void:
	track = t; easy = is_easy; laps = t.laps
	if seed_value >= 0: rng.seed = seed_value
	else: rng.randomize()
	var row := [2, 0, 1, 3, 4, 5] # 玩家從第二排出發
	for i in racers.size():
		var k := Kart.new()
		k.i = i; k.id = racers[i].id; k.special = racers[i].special; k.player = i == 0
		k.prog = -8.0 - (row[i] / 2) * 7.0; k.d = 3.0 if row[i] % 2 else -3.0
		k.charge = rng.randf() * .4 if i else .35
		k.skill = .87 + i * .018 if easy else .95 + i * .02
		k.gap = (i - 3) * 9.0
		karts.append(k)
	player = karts[0]
	cells.resize(ceili(t.length / CELL))
	for i in cells.size(): cells[i] = []
	for i in t.items.size():
		var it := Item.new()
		it.type = t.items[i].type; it.s = t.items[i].s; it.d = t.items[i].d; it.i = i
		items.append(it); cells[int(it.s / CELL) % cells.size()].append(it)

func near(s: float, ahead: int) -> Array:
	var o := []
	var c := int(track.wrap(s) / CELL)
	for i in range(-1, ahead + 1): o.append_array(cells[posmod(c + i, cells.size())])
	return o

func emit(t: String, k: Kart, x = null) -> void: events.append({"t": t, "k": k, "x": x})

func order() -> Array:
	var a := karts.duplicate()
	a.sort_custom(func(p, q): return (p.place if p.place else 99) < (q.place if q.place else 99) if p.place != q.place else p.prog > q.prog)
	return a

func rank(k: Kart) -> int: return order().find(k) + 1

func add_boost(k: Kart, t: float, m: float) -> void:
	k.boost = maxf(k.boost, t); k.boost_mul = maxf(m, k.boost_mul)

func safe(k: Kart) -> bool: return k.shield > 0 or k.giant > 0 or k.fly > 0 or k.place > 0

func hit(k: Kart, kind: String) -> void:
	if safe(k) or k.spin > 0: return
	k.spin = .8; k.slow = 1.0; k.v *= .55; k.boost = 0.0; emit("hit", k, kind)

func use(k: Kart) -> bool:
	if k.charge < 1 or k.place or k.spin > 0 or k.frozen > 0 or time <= 0: return false
	k.charge = 0.0
	var foes: Array[Kart] = []
	for o in karts: if o != k and not o.place and not (easy and o.player): foes.append(o) # 輕鬆模式不攻擊玩家
	var ahead := foes.filter(func(o): return o.prog > k.prog)
	ahead.sort_custom(func(a, b): return a.prog < b.prog)
	match k.special:
		"dash": add_boost(k, 2.4, 1.6)
		"shield": k.shield = 6.0; add_boost(k, 1.4, 1.4)
		"beans":
			for o in [-1, 0, 1]:
				var b := Bean.new(); b.s = k.prog - 5; b.d = clampf(k.d + o * 2.6, -7, 7); b.by = k.i; beans.append(b)
			add_boost(k, 1.6, 1.42)
		"zap":
			for o in ahead.slice(0, 3): if not safe(o): o.slow = 1.5; o.spin = .8; emit("zapped", o)
			add_boost(k, 1.5, 1.42)
		"freeze":
			for o in ahead.slice(0, 1): if not safe(o): o.frozen = 1.6; emit("frozen", o)
			add_boost(k, 1.8, 1.42)
		"giant": k.giant = 4.5; add_boost(k, 2.2, 1.36)
		"fly": k.fly = 3.0; add_boost(k, 3, 1.42)
		"stomp": # 跳起來用力踩，附近的車會被震到
			k.vy = 9.0; k.y = .01
			for o in foes: if absf(o.prog - k.prog) < 20: hit(o, "stomp")
			add_boost(k, 2, 1.5)
		"magnet": k.magnet = 6.0; add_boost(k, 1.8, 1.42)
	emit("special", k)
	return true

func ai(k: Kart, dt: float, close: Array) -> void:
	k.think -= dt
	if k.think <= 0: k.think = 1 + rng.randf() * 2; k.target = (rng.randf() * 2 - 1) * 5.5
	for f in track.forks:
		var to := track.delta(f.a, k.prog)
		if to < 30 and to > f.a - f.b and absf(k.target) < 3.6: k.target = -5.0 if k.target < 0 else 5.0
	for it: Item in close:
		if it.type != "cone" or it.off: continue
		var to := track.delta(it.s, k.prog)
		if to > 0 and to < 22 and absf(it.d - k.target) < 2.4: k.target = it.d + (-3.4 if it.d > 0 else 3.4)
	k.steer = clampf((k.target - k.d) * .5, -1, 1)
	if k.charge >= 1 and rng.randf() < dt * .4: use(k)

func step(dt: float) -> void:
	time += dt
	var edge := Track.HALF - .9
	for k in karts:
		k.boost = maxf(0, k.boost - dt); k.shield = maxf(0, k.shield - dt); k.giant = maxf(0, k.giant - dt); k.fly = maxf(0, k.fly - dt)
		k.magnet = maxf(0, k.magnet - dt); k.slow = maxf(0, k.slow - dt); k.spin = maxf(0, k.spin - dt); k.frozen = maxf(0, k.frozen - dt)
		if k.boost == 0: k.boost_mul = 1.0
		k.charge = minf(1, k.charge + dt / (13.0 if k.player else 20.0))
		var close := near(k.prog, 1)
		if not k.player or k.place: ai(k, dt, close)
		var c := track.bend(k.prog)
		var want := BASE * k.boost_mul
		if not k.player:
			want *= k.skill
			if not k.place and not player.place: want *= 1 + clampf((player.prog + k.gap - k.prog) / 160, -.2 if easy else -.1, .06 if easy else .1)
		if k.slow > 0: want *= .62
		if k.frozen > 0: want = 6.0
		if k.place: want = BASE * .75
		if absf(k.d) > edge and k.fly == 0: want *= .84
		want *= 1 - clampf(c.y, -.2, .2) * .4
		k.v += (want - k.v) * minf(1, dt * (1.9 if want > k.v else 3.0))

		# 轉彎：彎道會把車往外甩，輕鬆模式幾乎抵銷並自動回到路中間
		var dv := k.steer * STEER - c.x * k.v * ((1.2 if easy else 6.0) if k.player else 1.5)
		if easy and k.player and k.steer == 0: dv -= clampf(k.d - clampf(k.d, -3.5, 3.5), -3, 3) * 1.6
		if absf(k.d) > edge: dv -= signf(k.d) * (absf(k.d) - edge) * 14
		k.dv += (dv - k.dv) * minf(1, dt * 9)
		var before := k.d
		k.d = clampf(k.d + k.dv * dt, -Track.HALF - .8, Track.HALF + .8)
		k.prog += k.v * dt / maxf(.6, 1 - c.x * k.d) # 走內側比較短

		if k.fly > 0 or k.y > 0:
			k.vy += (((3.4 if k.fly > .35 else 0.0) - k.y) * 22 - k.vy * 6) * dt
			k.y = maxf(0, k.y + k.vy * dt)
			if k.y == 0: k.vy = 0.0
		for f in track.forks: # 分隔島
			var x := track.delta(k.prog, f.a)
			if x > -4 and x < f.b - f.a and absf(k.d) < 2.7 and k.fly == 0:
				k.d += (-1 if (k.d if k.d else k.dv) < 0 else 1) * minf(2.7 - absf(k.d), dt * 22)
		for it: Item in close:
			if it.off > time: continue
			var reach := 14.0 if k.magnet > 0 and it.type == "star" else 0.0
			if absf(track.delta(it.s, k.prog)) > 2 + reach: continue
			var gap := absf(it.d - k.d)
			if it.type == "star":
				if k.player and gap < 2.1 + reach and (k.y < 2 or reach):
					it.off = time + 12; k.stars += 1; k.charge = minf(1, k.charge + .06); emit("star", k)
			elif it.type == "pad":
				if gap < 2.4 and k.y < 1.5 and k.boost < .9: add_boost(k, 1.2, 1.45); emit("pad", k)
			elif gap < 1.5 and k.y < 1.5: it.off = time + 8; hit(k, "cone")
		for b in beans:
			if b.by != k.i and not (easy and k.player) and k.y < 1.5 and absf(track.delta(b.s, k.prog)) < 1.6 and absf(b.d - k.d) < 1.5: b.ttl = 0.0; hit(k, "bean")
		var lap := floori(k.prog / track.length)
		if lap > k.lap:
			k.lap = lap
			if lap >= laps and not k.place:
				finished += 1; k.place = finished; emit("finish", k)
				if k.player: done = true
			elif not k.place: emit("lap", k, lap)
		k.lean = (k.d - before) / dt
	for b in beans: b.ttl -= dt
	beans = beans.filter(func(b): return b.ttl > 0)

	for i in karts.size(): for j in range(i + 1, karts.size()): # 車碰車只會彈開
		var a := karts[i]
		var b := karts[j]
		if absf(track.delta(a.prog, b.prog)) > 2.7 or absf(a.y - b.y) > 1.6: continue
		var dd := a.d - b.d
		var w := 1.9 + (.8 if a.giant else 0.0) + (.8 if b.giant else 0.0)
		if absf(dd) > w: continue
		var push := (w - absf(dd)) * .5 * minf(1, dt * 14) * (1 if dd >= 0 else -1)
		if not a.giant: a.d += push * (2 if b.giant else 1)
		if not b.giant: b.d -= push * (2 if a.giant else 1)
		if a.giant and not b.giant and not b.spin and not (easy and b.player): hit(b, "giant")
		if b.giant and not a.giant and not a.spin and not (easy and a.player): hit(a, "giant")
		if (a.player or b.player) and time - last_bump > .5: last_bump = time; emit("bump", a if a.player else b)
