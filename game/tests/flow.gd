# 用觸控事件走完整流程：godot --path game -s tests/flow.gd
extends SceneTree
var m: Node
var fails := 0
func _init() -> void: go.call_deferred()
func check(ok: bool, t: String) -> void: print("OK   " if ok else "FAIL ", t); if not ok: fails += 1
func frames(n: int) -> void: for i in n: await process_frame
func touch(at: Vector2, down: bool, i := 0) -> void: var e := InputEventScreenTouch.new(); e.index = i; e.position = root.get_final_transform() * at; e.pressed = down; Input.parse_input_event(e)
func tap(c: Control) -> void: var p := c.get_global_rect().get_center(); touch(p, true); await frames(3); touch(p, false); await frames(3)
func button(n: Node, name: String, arg = null) -> Button:
	for b in n.find_children("*", "Button", true, false):
		if not b.is_visible_in_tree(): continue
		for c in b.pressed.get_connections(): if c.callable.get_bound_arguments() == [name, arg] or b.get_meta("act", []) == [name, arg]: return b
	return null
func press(name: String, arg = null) -> void: var b := button(m.ui, name, arg); check(b != null, "找到按鈕 %s %s" % [name, arg if arg else ""]); if b: await tap(b)
func settle() -> void: await create_timer(1.1).timeout
func go() -> void:
	var g: Node = root.get_node("Game"); g.save.mute = false
	RenderingServer.render_loop_enabled = false # 不需要畫面；搭配 --fixed-fps 60
	m = load("res://main.tscn").instantiate(); m.still = true; root.add_child(m); await frames(5)
	await press("mute"); check(g.save.mute, "靜音"); await press("easy", false); check(not g.save.easy, "切換普通"); await press("easy", true)
	await press("cycle", 1); check(m.shown == "ember", "換下一隻"); await press("go"); await settle(); check(m.mode == "race", "開始比賽"); m.count = .01; await frames(3)
	var s: Vector2 = root.get_visible_rect().size
	touch(Vector2(30, s.y * .6), true, 0); await frames(20); check(m.race.player.d < -3.2 and m.ui.steer < 0, "按左邊轉彎"); m.race.player.charge = 1.0; touch(m.ui.n.power.get_global_rect().get_center(), true, 1); await frames(3); check(m.race.player.boost > 0 and m.ui.steer < 0, "轉彎同時放絕招"); touch(m.ui.n.power.get_global_rect().get_center(), false, 1); touch(Vector2(30, s.y * .6), false, 0); await frames(3); check(m.ui.steer == 0, "放開回正")
	await press("pause"); check(m.mode == "paused", "暫停"); await press("resume"); check(m.mode == "race", "繼續"); m._notification(1007); await frames(2); check(m.mode == "paused", "返回鍵暫停"); await press("resume")
	while not m.race.done: m.race.step(1.0 / 60)
	await create_timer(3.0).timeout; check(m.mode == "result", "結果畫面"); check("jungle" in g.save.tracks, "開放下一條賽道"); check(g.save.stars > 0, "得到星星"); await press("home"); await settle(); check(m.mode == "home", "回首頁")
	g.save.stars = 500; await press("sheet", "tracks"); await press("track", "beach"); check(g.save.track == "meadow", "未開放不能選"); await press("track", "jungle"); await settle(); check(m.track.id == "jungle", "換賽道")
	await press("sheet", "garage"); await press("ride", "truck"); check(g.save.ride == "truck" and g.save.stars == 460, "買車")
	var b := button(m.ui, "wheel", "flower"); var p: Vector2 = m.ui.n.scroll.get_global_rect().get_center(); touch(p, true); for i in 12: var e := InputEventScreenDrag.new(); e.index = 0; e.position = root.get_final_transform() * (p - Vector2(0, i * 14)); e.relative = Vector2(0, -14); Input.parse_input_event(e); await frames(1)
	touch(p - Vector2(0, 154), false); await frames(3); check(m.ui.n.scroll.scroll_vertical > 60 and g.save.stars == 460, "手指捲動不會誤按"); check(b != null, "輪胎清單"); m.ui.n.scroll.ensure_control_visible(b); await frames(30); await tap(b); check(g.save.wheel == "flower", "買輪胎"); await press("close")
	await press("sheet", "team"); await press("mon", "pod"); check(m.shown == "pod" and g.save.mon != "pod", "看未擁有的怪獸"); await press("go"); check("pod" in g.save.mons, "解鎖怪獸")
	var saved: String = JSON.stringify(g.save); g.restore(); check(JSON.stringify(g.save) == saved or g.save.mon == "pod" and g.save.wheel == "flower" and g.save.stars == int(JSON.parse_string(saved).stars), "重開後進度還在"); print("通過" if fails == 0 else "失敗 %d" % fails); quit(1 if fails else 0)
