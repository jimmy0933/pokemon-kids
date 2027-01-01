# 截圖：xvfb-run godot --path game -s tests/shot.gd -- 輸出資料夾 home:賽道:選手 race:賽道:秒數 result:賽道 sheet:種類
extends SceneTree
func _init() -> void: go.call_deferred()
func go() -> void:
	var a := OS.get_cmdline_user_args(); var g: Node = root.get_node("Game"); var s: Dictionary = g.save
	s.merge({"stars": 88, "tracks": g.data.tracks.duplicate(), "mons": ["dino", "ember", "bubble", "pod"], "runs": {"dino": 3, "ember": 9}, "best": {"meadow": 1, "jungle": 3}}, true); s.mute = true
	var m: Node = load("res://main.tscn").instantiate(); m.still = true; root.add_child(m); await process_frame
	for x in a.slice(1):
		var p := x.split(":"); s.track = p[1] if p.size() > 1 and p[0] != "sheet" else s.track
		if p[0] == "home": s.mon = p[2] if p.size() > 2 else "dino"; m.home()
		elif p[0] == "sheet": m.home(); m.ui.sheet(p[1], m.shown); for i in 5: await process_frame
		elif p[0] in ["race", "result"]:
			s.mon = p[3] if p.size() > 3 else "dino"; m.start(); m.count = 0; var secs := float(p[2]) if p[0] == "race" else 300.0; m.race.player.charge = 0
			while m.race.time < secs and not m.race.done: m.race.step(1.0 / 60); m.race.player.charge = minf(m.race.player.charge, .8)
			m.race.events.clear(); m.chase(m.race.player, 0, true); if p[0] == "result": m.finish()
		if p[0] == "race" and p.size() > 4: # 第五欄：boost、special、drift，實際跑幾格再拍
			m.mode = "race"; var k: Race.Kart = m.race.player; if p[4] == "boost": m.race.add_boost(k, 2, 1.45); m.race.emit("pad", k)
			elif p[4] == "special": k.charge = 1.0; m.race.use(k)
			elif p[4] == "drift": m.ui.steer = 1.0; m.touches[0] = 1.0
			for i in 12: await process_frame
			m.ui.steer = 0; m.touches.clear()
		for i in 6: m.ui.fade.visible = false; await process_frame
		await RenderingServer.frame_post_draw; root.get_texture().get_image().save_png("%s/%s.png" % [a[0], x.replace(":", "_")])
		print(x, " 物件 ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " 三角形 ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
	quit()
