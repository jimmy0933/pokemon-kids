# 流程、鏡頭與操作
extends Node3D

const HOME_S := 52.0 # 首頁展示位置
const STEP := 1.0 / 60
const PRAISE := ["太棒了", "好厲害"]
var ui := Ui.new()
var snd := Sound.new()
var fx := Fx.new()
var cam := Camera3D.new()
var world: World
var track: Track
var race: Race
var cars: Array = []
var hero: Racer
var beans: Array = []
var shown := ""
var mode := "home"
var clock := 0.0
var count := 0.0
var last_count := 9
var acc := 0.0
var end_t := 0.0
var hud_t := 0.0
var show_t := 0.0
var rush := 0.0
var flash := 0.0
var combo := 0
var combo_t := 0.0
var touches := {}
var c_d := 0.0; var c_s := 0.0; var c_y := 0.0; var c_fov := 70.0; var shake := 0.0
var slow_t := 0.0
var slow_n := 0
var still := false # 測試拍照時固定解析度

func _ready() -> void:
	shown = Game.save.mon
	cam.near = .3; cam.far = 1300; cam.keep_aspect = Camera3D.KEEP_HEIGHT; add_child(cam); add_child(fx); add_child(snd); add_child(ui); ui.act.connect(on_act)
	DisplayServer.screen_set_keep_on(true); snd.mute(Game.save.mute)
	var px := DisplayServer.window_get_size().x # 2K 螢幕降一點，省電又看不出差別
	if px > 1200: get_viewport().scaling_3d_scale = 1200.0 / px
	home()

func open_world(id: String) -> void:
	if track and track.id == id: return
	if world: world.free()
	track = Track.open(id); world = World.new(); add_child(world); world.setup(track)

func my_racer(id: String) -> Racer:
	var g: Dictionary = Game.save
	return Racer.new().setup(Game.mon(id), Game.by(Game.data.cars, g.ride), Game.by(Game.data.paints, g.paint), g.wheel, Game.level(id))

func clear_cars() -> void:
	for c in cars: c.o.queue_free()
	for b in beans: b.queue_free()
	cars = []; beans = []

func show_hero() -> void:
	if hero: hero.queue_free()
	hero = my_racer(shown); var p := track.pos(HOME_S, 0); hero.position = p.vec(); hero.hop = clock; add_child(hero)
	for it in track.items.size(): world.views[it].visible = absf(track.delta(track.items[it].s, HOME_S + 6)) > 16

func home() -> void:
	mode = "home"; race = null; clear_cars(); snd.engine(false); open_world(Game.save.track); shown = Game.save.mon; show_hero(); ui.show_only(["home"]); ui.paint(shown); snd.play("home")

func start() -> void:
	open_world(Game.save.track); mode = "race"; clear_cars()
	if hero: hero.queue_free(); hero = null
	for v in world.views: v.visible = true
	var me := Game.mon(Game.save.mon); var foes: Array = Game.data.monsters.filter(func(m): return m.id != me.id); foes.shuffle(); var list: Array = [me] + foes.slice(0, 5)
	race = Race.new(track, list, Game.save.easy); var rides: Array = Game.data.cars.filter(func(x): return x.id != Game.save.ride); rides.shuffle() # 對手開不同的車
	for i in list.size():
		var o := my_racer(me.id) if i == 0 else Racer.new().setup(list[i], rides[i], null, Game.data.wheels[i % Game.data.wheels.size()].id, mini(Game.level(me.id), 1 + i % 3))
		add_child(o); cars.append({"o": o, "k": race.karts[i], "m": list[i]})
	count = 3.6; last_count = 9; end_t = 0; acc = 0; touches.clear(); ui.steer = 0; shake = 0; c_fov = 69; chase(race.player, 0, true)
	ui.n.ptype.text = me.type; ui.power_color = Color(me.color); ui.set_map(track); ui.show_only(["hud"]); ui.hud(race, cars); snd.play(track.id)

func finish() -> void:
	mode = "result"; end_t = 0; snd.engine(false); var g: Dictionary = Game.save; var p := race.player.place; var win := int(Game.data.prize[p - 1]) + race.player.stars / 3; g.stars += win
	var news: Array[String] = []; var m: Dictionary = cars[0].m; var old := Game.level(m.id); g.runs[m.id] = int(g.runs.get(m.id, 0)) + 1
	if Game.level(m.id) > old:
		news.append("%s長大了" % m.name); cars[0].o.queue_free(); var o := my_racer(m.id); add_child(o); cars[0].o = o; o.drive(race.player, track, clock, .01); fx.burst(o.position, 80, [m.color, "#ffffff", "#ffe45c"], 12, .7, 7)
	var i: int = Game.data.tracks.find(track.id)
	if i + 1 < Game.data.tracks.size() and not Game.data.tracks[i + 1] in g.tracks: g.tracks.append(Game.data.tracks[i + 1]); news.append("新賽道：" + Game.tracks[i + 1].name)
	if not g.best.has(track.id) or p < g.best[track.id]: g.best[track.id] = p
	for x in Game.data.monsters: if not x.id in g.mons and x.price <= g.stars: news.append("可以解鎖%s了" % x.name); break
	Game.store(); ui.result(p, win, "　".join(news), race.order(), cars); ui.show_only(["result"]); snd.play("home"); snd.say("%s，第%d名，得到%d顆星星。%s" % [PRAISE[0 if p == 1 else 1], p, win, "，".join(news)])

func spend(v: int) -> bool:
	if Game.save.stars < v: snd.fx("no"); snd.say("還差%d顆星星，去比賽就有喔" % (v - Game.save.stars)); return false
	Game.save.stars -= v; snd.fx("buy"); return true

# ---- 按鈕 ----
func on_act(a: String, x) -> void:
	var g: Dictionary = Game.save
	match a:
		"cycle":
			var l: Array = Game.data.monsters.map(func(m): return m.id); shown = l[posmod(l.find(shown) + x, l.size())]
			if shown in g.mons: g.mon = shown; Game.store()
			show_hero(); ui.paint(shown); snd.fx("tap"); snd.say(Game.mon(shown).name)
		"sheet":
			snd.fx("tap"); if x == "garage" and shown != g.mon: shown = g.mon; show_hero()
			if x == "team": snd.say("選一位選手")
			ui.sheet(x, shown)
		"close": snd.fx("tap"); ui.show_only(["home"]); ui.paint(shown)
		"mute": g.mute = not g.mute; snd.mute(g.mute); Game.store(); ui.paint(shown)
		"easy": g.easy = x; Game.store(); ui.paint(shown); snd.fx("tap"); snd.say("輕鬆，車子會幫忙轉彎" if x else "普通，要自己轉彎喔")
		"mon": # 已擁有直接換上；未擁有先看看，回首頁按解鎖
			var m := Game.mon(x); var own: bool = x in g.mons; shown = x; if own: g.mon = x; Game.store()
			snd.fx("tap"); snd.say("%s，出發吧" % m.name if own else "%s，需要%d顆星星" % [m.name, m.price]); show_hero(); ui.show_only(["home"]); ui.paint(shown)
		"track":
			if not x in g.tracks: snd.fx("no"); snd.say("先跑完前一條賽道喔"); return
			snd.fx("tap"); snd.say(Game.by(Game.tracks, x).name); if x == g.track: return
			g.track = x; Game.store(); ui.wipe(func(): open_world(x); show_hero(); ui.show_only(["home"]))
		"ride", "paint", "wheel":
			var item := Game.by(Game.data[{"ride": "cars", "paint": "paints", "wheel": "wheels"}[a]], x)
			if not x in g[a + "s"]:
				if not spend(int(item.price)): return
				g[a + "s"].append(x)
			else: snd.fx("tap")
			g[a] = x; Game.store(); snd.say(item.name); show_hero(); ui.sheet("garage", shown)
		"go":
			var m := Game.mon(shown)
			if not shown in g.mons:
				if not spend(int(m.price)): return
				g.mons.append(shown); g.mon = shown; Game.store(); ui.paint(shown); hero.hop = clock; fx.burst(hero.position, 60, ["#ff5d6c", "#ffd23f", "#4fc18b", "#35a8f0"], 11, .5); snd.say("%s加入了" % m.name); return
			g.mon = shown; Game.store(); snd.fx("tap"); ui.wipe(start)
		"start": ui.wipe(start)
		"home": ui.wipe(home)
		"pause": pause()
		"resume": mode = "race"; touches.clear(); set_steer(); ui.show_only(["hud"])

func pause() -> void:
	if mode != "race" or end_t > 0: return
	mode = "paused"; snd.engine(false); ui.show_only(["hud", "paused"])

func _notification(w: int) -> void:
	if w == NOTIFICATION_WM_GO_BACK_REQUEST:
		if ui.is_open("sheet"): ui.show_only(["home"]); ui.paint(shown)
		elif mode == "race": pause()
		elif mode == "paused" or mode == "result": ui.wipe(home)
		else: get_tree().quit()
	elif w == NOTIFICATION_APPLICATION_PAUSED and is_inside_tree(): pause()

# ---- 操作：按住左右半邊轉彎，可多指 ----
func set_steer() -> void:
	var v := 0.0
	for t in touches.values(): v = t
	if Input.is_key_pressed(KEY_LEFT): v = -1.0
	if Input.is_key_pressed(KEY_RIGHT): v = 1.0
	if v != ui.steer: ui.steer = v; for h in ui.n.hint.values(): h.queue_redraw()

func _input(e: InputEvent) -> void:
	if mode != "race": return
	var mid := get_viewport().get_visible_rect().size.x / 2
	if e is InputEventScreenTouch:
		if e.pressed:
			if ui.n.pause.get_global_rect().grow(8).has_point(e.position): return
			if ui.n.power.get_global_rect().has_point(e.position):
				if count <= 0: race.use(race.player)
			else: touches[e.index] = -1.0 if e.position.x < mid else 1.0
		else: touches.erase(e.index)
	elif e is InputEventScreenDrag and touches.has(e.index): touches[e.index] = -1.0 if e.position.x < mid else 1.0
	elif e is InputEventKey and e.pressed and not e.echo:
		if e.keycode == KEY_SPACE and count <= 0: race.use(race.player)
		if e.keycode == KEY_ESCAPE: pause()
	set_steer()

# ---- 比賽事件 ----
func events() -> void:
	for e in race.events:
		var k: Race.Kart = e.k; var me := k.player; var p := track.pos(k.prog, k.d); var at := Vector3(p.x, p.y + k.y, p.z); var fwd := Vector3(p.tx, 0, p.tz); var run := fwd * k.v * .85
		match e.t:
			"star":
				if me: combo = combo + 1 if clock - combo_t < 1.2 else 0; combo_t = clock; snd.fx("star", -4, [1.0, 1.125, 1.25, 1.5, 1.667, 2.0][mini(combo, 5)]) # 連續撿會越來越高音
				fx.puff(at + fwd * 2 + Vector3.UP, run, 2.6, .28, "#fff0a0", 0, 3, Fx.STAR); fx.burst(at, 7, ["#ffe45c", "#ffffff"], 6, .5, 9, Fx.STAR, run)
			"pad": fx.ring(at, "#ffd23f", 5, .35, run); fx.burst(at, 14, ["#ffd23f", "#ff9a3c"], 8, .6, 14, Fx.SPARK, run); if me: shake = .5; flash = 1.0
			"special":
				var m: Dictionary = cars[k.i].m
				if m.special == "stomp":
					for i in 40: var a := i / 40.0 * TAU; var v := Vector3(cos(a), 0, sin(a)); if v.dot(fwd) > .05: fx.puff(at + Vector3(0, .4, 0), v * 20 + fwd * 26 + Vector3(0, 1.2, 0), .9, .55, "#b99a74" if i % 2 else "#d8c4a4", 0, 3, Fx.SMOKE)
					fx.ring(at, "#ffcf7a", 16, .5, run); if me: snd.fx("stomp")
				fx.ring(at, m.color, 8, .4, run); fx.puff(at + Vector3.UP, run, 3.0, .3, m.color, 0, 8, Fx.STAR); fx.burst(at, 22, [m.color, "#ffffff", "#ffe45c"], 10, .7, 8, Fx.SPARK, run); fx.burst(at, 10, [m.color, "#ffffff"], 6, .6, 4, Fx.STAR, run)
				if me: snd.special(m.special); ui.pop(m.move, true); snd.say(m.move); shake = .8; flash = 1.0
			"hit": if e.x == "stomp": fx.dust(at, 8, "#cdb48c", 4, .8)
			"zapped":
				var q := at + Vector3(randf() - .5, 9, randf() - .5) # 一節一節的閃電
				for i in 9: var to := at + Vector3((randf() - .5) * 1.6, 8.0 - i, (randf() - .5) * 1.6) if i < 8 else at; fx.puff((q + to) / 2, (to - q) * 20, 1.1, .22, "#a9b8ff" if i % 2 else "#fff6c0", 0, 0, Fx.SPARK); q = to
				fx.puff(at + Vector3.UP * .6, Vector3.ZERO, 4, .25, "#c8d4ff", 0, 2, Fx.STAR); fx.burst(at, 14, ["#fff06a", "#a9b8ff"], 9, .6, 14, Fx.SPARK); fx.ring(at, "#a9b8ff", 5, .3)
			"frozen": fx.burst(at, 14, ["#c9f3ff", "#ffffff"], 6, .7, 8, Fx.STAR); fx.dust(at, 8, "#dff4ff", 3, .9); fx.ring(at, "#9fe8ff", 4, .4)
			"bump": snd.fx("bump"); shake = maxf(shake, .35); fx.burst(at, 12, ["#fff0c0", "#ffb04a"], 7, .5, 16, Fx.SPARK, run)
			"lap": if me: snd.fx("lap"); var s := "最後一圈" if e.x == race.laps - 1 else "第 %d 圈" % (e.x + 1); ui.pop(s, true); snd.say(s)
			"finish": if me:
				snd.duck = 2.0; snd.fx("win"); ui.pop("終點", true); end_t = 2.2; flash = 1.0
				for i in 90: fx.puff(at + fwd * 14 + Vector3((randf() - .5) * 18, 6 + randf() * 7, (randf() - .5) * 18), Vector3(0, -2, 0), .55, 3, ["#ff5d6c", "#ffd23f", "#4fc18b", "#35a8f0", "#ffffff"][i % 5], 1)
		if e.t == "hit":
			fx.puff(at + Vector3.UP * .8, Vector3.ZERO, 3.2, .2, "#fff0c0", 0, 6, Fx.STAR); fx.burst(at, 18, ["#ffffff", "#ffd23f", "#ff7a4f"], 9, .6, 16, Fx.SPARK); fx.dust(at, 9, "#b8aca0", 4, .9)
			if me: snd.fx("hit"); shake = 1.0
		if e.t in ["zapped", "frozen"] and me: snd.fx("zap" if e.t == "zapped" else "freeze", 0, 1.0, "fx_" if e.t == "zapped" else "sp_")
	race.events.clear()
	while beans.size() < race.beans.size(): var b := Racer.solid("bean"); add_child(b); beans.append(b)
	for i in beans.size(): beans[i].visible = i < race.beans.size(); if beans[i].visible: var p := track.pos(race.beans[i].s, race.beans[i].d); beans[i].position = Vector3(p.x, p.y + .75, p.z)

# 每台車的尾焰、煙塵與火花
func trail(c: Dictionary, p: Track.At, dt: float) -> void:
	var k: Race.Kart = c.k; var o: Racer = c.o; var z := o.size * Racer.SIZE; var f := Vector3(p.tx, 0, p.tz); var side := Vector3(-p.tz, 0, p.tx); var at := Vector3(p.x, p.y + k.y, p.z); var b := at - f * 1.9 * z; var lean := clampf(k.lean, -16, 16); var ground := k.y < .3
	if k.boost > 0:
		if not c.get("fast", false): fx.ring(at, "#ffb04a", 5, .35, f * k.v * .7); fx.dust(b, 9, "#c9beb0", 3, .9, f * k.v * .2) # 起步爆發
		for s in [-.42, .42]:
			if randf() < dt * 45: fx.puff(b + side * s * z + Vector3(0, .6 * z, 0), f * k.v * .6 + Vector3(0, .6, 0), .9 * z, .22, "#ff5a2b" if k.special == "dash" else "#ff8a2e", 0, 1.2, Fx.FIRE)
		if randf() < dt * 40: fx.puff(b + side * (randf() - .5) + Vector3(0, .3, 0), f * k.v * .35 + side * (randf() - .5) * 7 + Vector3(0, 2 + randf() * 3, 0), .5, .35, "#ffb04a", 14, 0, Fx.SPARK)
		if ground and randf() < dt * 22: fx.puff(b + side * (randf() - .5) * 1.4 * z + Vector3(0, .15, 0), f * k.v * .15 + Vector3(0, .8, 0), .6, .6, "#b8ada2", 0, 2.6, Fx.SMOKE, .7)
	elif k.v > 20 and ground and randf() < dt * 10: fx.puff(b + Vector3(0, .15, 0), f * 9 + Vector3(0, .8, 0), .35, .45, "#b8ada2", 0, 1.5, Fx.SMOKE, .5)
	c.fast = k.boost > 0
	if absf(lean) > 10 and ground and k.v > 12: # 甩尾：輪胎冒煙加火花
		if randf() < dt * 34: fx.puff(b - side * signf(lean) * .9 * z + Vector3(0, .15, 0), f * 7 + Vector3(0, 1.2, 0), .5, .6, "#d5cec6", 0, 2.4, Fx.SMOKE, .8)
		if randf() < dt * 20: fx.puff(b - side * signf(lean) * .9 * z + Vector3(0, .1, 0), f * k.v * .5 - side * signf(lean) * 4 + Vector3(0, 3, 0), .4, .3, "#ffd27a", 14, 0, Fx.SPARK)
	if k.fly > 0 and randf() < dt * 50: var a := clock * 12 + randf(); fx.puff(at + Vector3(cos(a) * 1.5, -.1, sin(a) * 1.5), f * k.v * .7 + Vector3(0, -3, 0), .5, .4, "#c9fff4", 0, 1, Fx.SMOKE, .6)
	if k.magnet > 0 and randf() < dt * 30: var a := clock * 9; fx.puff(at + Vector3(cos(a) * 1.9, .9, sin(a) * 1.9), f * k.v * .85, .6, .35, "#ffe45c", 0, 0, Fx.STAR)

func chase(k: Race.Kart, dt: float, snap := false) -> void:
	c_d += (k.d * .8 - c_d) * (1.0 if snap else minf(1, dt * 6)); c_s = k.prog if snap else c_s + (k.prog - c_s) * minf(1, dt * 14)
	c_fov += ((85.0 if k.boost > 0 else 69.0) - c_fov) * minf(1, dt * 4); shake = maxf(0, shake - dt * 2)
	var a := track.pos(c_s - 9.2, c_d); var me := track.pos(k.prog, c_d); var b := track.pos(k.prog + 13, c_d * .75); var y := me.y + 6.1 + k.y * .5 + (1.3 if k.giant > 0 else 0.0); c_y = y if snap else c_y + (y - c_y) * minf(1, dt * 7)
	var to := (Vector2(me.x - a.x, me.z - a.z).normalized() * .5 + Vector2(b.x - a.x, b.z - a.z).normalized() * .5).normalized() # 看向主角與前方之間，彎道也不會把主角擠到邊邊
	var sh := shake * .3; cam.fov = c_fov; cam.look_at_from_position(Vector3(a.x + (randf() - .5) * sh, maxf(c_y, a.y + 3) + (randf() - .5) * sh, a.z), Vector3(a.x + to.x * 22, b.y + .6, a.z + to.y * 22))

# ---- 主迴圈 ----
func _process(dt: float) -> void:
	if mode == "paused": return
	pace(dt); dt = minf(dt, .1); clock += dt
	if mode == "race":
		if count > 0:
			count -= dt; var n := ceili(count)
			if n != last_count and n <= 3: last_count = n; ui.pop(str(n) if n > 0 else "衝", false); snd.fx("count" if n > 0 else "go"); if n <= 0: snd.say("出發")
		else:
			acc = minf(acc + dt, .1); race.player.steer = ui.steer
			while acc >= STEP: race.step(STEP); acc -= STEP
			events()
		snd.engine(true, race.player.v, race.player.boost > 0, clampf((absf(race.player.lean) - 8) / 8, 0, 1) if race.player.y < .3 and race.player.v > 12 else 0.0, dt, count > 0); hud_t -= dt
		if hud_t < 0: hud_t = .05; ui.hud(race, cars)
		ui.n.power.scale = Vector2.ONE * (1.06 + sin(clock * 9) * .05 if ui.charge >= 1 else 1.0)
		if end_t > 0: end_t -= dt; if end_t <= 0: finish()
	elif mode == "result":
		race.step(minf(dt, .03)); race.events.clear(); show_t -= dt
		if show_t < 0: # 煙火
			show_t = .55; var p := track.pos(race.player.prog - 26 - randf() * 14, (randf() - .5) * 26).vec() + Vector3(0, 9 + randf() * 9, 0); var c: String = ["#ff5d8f", "#ffd23f", "#5fd36a", "#4fc3ff", "#b98cff", "#ff9a3c"].pick_random(); snd.fx("bang")
			for i in 46: var u := randf() * 2 - 1; var a := randf() * TAU; var q := sqrt(1 - u * u); fx.puff(p, Vector3(cos(a) * q, u, sin(a) * q) * (9 + randf() * 2), .85, 1.1, c if i % 4 else "#ffffff", 5, -.4)
	if race:
		for c in cars:
			var p: Track.At = c.o.drive(c.k, track, clock, dt); var gap := track.delta(c.k.prog, race.player.prog); var on: bool = c.k.player or ((gap < -5 or gap > 18) if mode == "result" else gap > -2.2) # 靠近鏡頭的車不顯示，避免擋住主角
			c.o.visible = on; if on and mode == "race" and gap < 90: trail(c, p, dt)
		if mode == "result": var k := race.player; var t := track.at(k.prog); var p: Vector3 = cars[0].o.position; var a := clock * .35; cam.fov = 62; cam.look_at_from_position(p + Vector3(t.tx * 8.2 + sin(a) * 2, 3, t.tz * 8.2 + cos(a) * 2), p - Vector3(0, .6, 0))
		else: chase(race.player, dt)
	elif hero:
		var p := track.pos(HOME_S, 0); var h := maxf(0, 1 - (clock - hero.hop) * 2.2); hero.position.y = p.y + absf(sin(h * TAU)) * h * 2; hero.rotation.y = p.yaw() + sin(clock * .55) * .55 - .45; hero.animate(clock, .3); hero.body.scale = Vector3(1.08, 1.08 + sin(clock * 3) * .025, 1.08)
		var c := track.pos(HOME_S + 18.5, .5); var v := get_viewport().get_visible_rect().size; cam.fov = 47 - maxf(0, v.x / v.y - .62) * 4.8; cam.look_at_from_position(Vector3(c.x, p.y + 3.9, c.z), Vector3(p.x, p.y + 1.35, p.z))
	fx.step(dt); world.update(clock, cam, race); rush += ((1.0 if mode == "race" and race.player.boost > 0 else 0.0) - rush) * minf(1, dt * 6); ui.lines.material.set_shader_parameter("rush", rush); flash = maxf(0, flash - dt * 2.8); ui.lines.material.set_shader_parameter("flash", flash)

# 手機跑不動時，先稍微降低 3D 解析度，再減少草量，最後關光暈
func pace(dt: float) -> void:
	if still or dt > .5: return
	slow_t += dt; slow_n += 1
	if slow_n < 90: return
	var avg := slow_t / slow_n; slow_t = 0; slow_n = 0; var v := get_viewport()
	if avg > 1.0 / 48:
		if v.scaling_3d_scale > .72: v.scaling_3d_scale -= .1
		elif v.msaa_3d == Viewport.MSAA_4X: v.msaa_3d = Viewport.MSAA_2X
		elif not world.thinned: world.thin()
		else: world.env.glow_enabled = false
