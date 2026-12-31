# 規則測試：godot --headless --path game -s tests/test.gd -- [分組 總組數]
extends SceneTree
var fails := 0
func check(ok: bool, msg: String) -> void: if not ok: fails += 1; print("FAIL ", msg)

func play(t: Track, mons: Array, easy: bool, seed_value: int, bot: bool, first := 0) -> Race:
	var list := []
	for i in 6: list.append(mons[(first + i) % mons.size()])
	var r := Race.new(t, list, easy, seed_value)
	while not r.done and r.time < 300:
		if bot: good(r)
		r.step(1.0 / 60)
		for k in r.karts: if not is_finite(k.prog + k.d + k.v + k.y) or absf(k.d) > 9.5: check(false, "車輛離開賽道"); return r
	return r

# 會看彎道、閃障礙、隨時放絕招的玩家
func good(r: Race) -> void:
	var p := r.player
	var t := 0.0
	for f in r.track.forks:
		var x := r.track.delta(f.a, p.prog)
		if x < 35 and x > -56: t = f.inner * 5
	var close := r.near(p.prog, 2)
	if t == 0: for it in close: if it.type == "pad" and r.track.delta(it.s, p.prog) > 0: t = it.d
	for it in close:
		var x := r.track.delta(it.s, p.prog)
		if it.type == "cone" and x > 0 and x < 25 and absf(it.d - t) < 2.5: t = it.d + (-3.5 if it.d > 0 else 3.5)
	p.steer = 1.0 if p.d < t - .5 else -1.0 if p.d > t + .5 else 0.0
	r.use(p)

func _init() -> void:
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/data.json"))
	var arg := OS.get_cmdline_user_args()
	var part := int(arg[0]) if arg.size() > 1 else 0
	var of := int(arg[1]) if arg.size() > 1 else 1
	var stat := {true: [0, 0, 0.0], false: [0, 0, 0.0]}
	for n in data.tracks.size():
		if n % of != part: continue
		var t := Track.open(data.tracks[n])
		var tight := 0.0
		for i in t.count: tight = maxf(tight, absf(t.data[i * 7 + 5]))
		check(1 / tight > 19, "%s 彎太急" % t.info.name)
		for i in range(0, t.count, 3): for j in range(i + 25, t.count, 3):
			if t.count - j + i >= 25: check(Vector2(t.data[i * 7] - t.data[j * 7], t.data[i * 7 + 2] - t.data[j * 7 + 2]).length() > 34, "%s 路段太近" % t.info.name)
		check(t.forks.size() > 0, "沒有捷徑")
		for easy in [true, false]:
			var r := play(t, data.monsters, easy, 3, false)
			check(r.done, "%s 不操作跑不完" % t.info.name)
			if easy: for e in r.events: check(not (e.k == r.player and e.t in ["zapped", "frozen"]), "輕鬆模式攻擊玩家")
			for m in range(n % 3, data.monsters.size(), 3): # 每隻怪獸認真玩
				var q := play(t, data.monsters, easy, 10 + m, true, m)
				check(q.done, "跑不完"); stat[easy][0] += 1; stat[easy][1] += 1 if q.player.place == 1 else 0; stat[easy][2] += q.time
	for easy in stat:
		var s: Array = stat[easy]
		var win: float = float(s[1]) / s[0]
		var sec: float = s[2] / s[0]
		print("輕鬆" if easy else "普通", " 場數 ", s[0], " 勝率 ", snappedf(win, .01), " 平均秒數 ", snappedf(sec, .1))
		check(win > (.6 if easy else .3), "勝率太低"); check(sec > 65 and sec < 110, "時間不對")
	print("通過" if fails == 0 else "失敗 %d" % fails)
	quit(1 if fails else 0)
