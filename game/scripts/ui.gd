# 介面：首頁、選單、比賽資訊、結果
class_name Ui extends CanvasLayer

signal act(name: String, arg)
const INK := Color("2a2140")
const PAPER := Color("fffaf0")
const SUN := Color("ffc91f")
const RED := Color("ff5a5f")
const GREEN := Color("3cc26b")
const BLUE := Color("2f8cf5")
static var heavy: Font = preload("res://assets/font/heavy.ttf")
static var bold: Font = preload("res://assets/font/bold.ttf")
static var card_shader := preload("res://shaders/card.gdshader")

var frame := Control.new() # 內容最寬 560，平板置中
var veil := ColorRect.new()
var lines := ColorRect.new()
var fade := ColorRect.new()
var screens := {}
var top := 0.0
var wallets: Array[Label] = []
var n := {} # 需要更新的元件
var sheet_kind := ""
var photos := {}
var lab := Node.new()

# ---- 元件 ----
static func box(c: Color, r := 24.0, b := 4.0, bc := INK, pad := 0.0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new(); s.bg_color = c; s.set_corner_radius_all(int(r)); s.set_border_width_all(int(b)); s.border_color = bc; s.anti_aliasing_size = 0.7; s.corner_detail = 12; s.set_content_margin_all(pad); return s

static func text(t: String, size: float, c := INK, f: Font = null, line := 0.0, drop := 0.0) -> Label:
	var l := Label.new(); l.text = t; var s := LabelSettings.new(); s.font = f if f else bold; s.font_size = int(size); s.font_color = c; s.outline_size = int(line); s.outline_color = INK
	if drop > 0: s.shadow_offset = Vector2(0, drop); s.shadow_color = INK; s.shadow_size = int(line)
	l.label_settings = s; l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER; l.mouse_filter = Control.MOUSE_FILTER_IGNORE; return l

static func icon(name: String, size: float, c := Color.WHITE) -> TextureRect:
	var t := TextureRect.new(); t.texture = load("res://assets/ui/%s.png" % name); t.modulate = c; t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED; t.custom_minimum_size = Vector2(size, size); t.mouse_filter = Control.MOUSE_FILTER_IGNORE; t.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.size_flags_horizontal = Control.SIZE_SHRINK_CENTER; return t

func btn(s: StyleBox, size: Vector2, name: String, arg = null) -> Button:
	var b := Button.new(); b.custom_minimum_size = size; b.focus_mode = Control.FOCUS_NONE; b.mouse_filter = Control.MOUSE_FILTER_PASS
	for k in ["normal", "hover", "pressed", "disabled"]: b.add_theme_stylebox_override(k, s)
	b.button_down.connect(func(): b.pivot_offset = b.size / 2; b.create_tween().tween_property(b, "scale", Vector2.ONE * .94, .05))
	b.button_up.connect(func(): b.create_tween().tween_property(b, "scale", Vector2.ONE, .18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT))
	b.set_meta("act", [name, arg])
	if name: b.pressed.connect(func(): act.emit(name, arg))
	return b

static func fill(c: Control, l := 0.0, t := 0.0, r := 0.0, b := 0.0) -> Control:
	c.set_anchors_preset(Control.PRESET_FULL_RECT); c.offset_left = l; c.offset_top = t; c.offset_right = -r; c.offset_bottom = -b; return c

static func inside(p: Control, c: Control) -> Control: p.add_child(c); fill(c); return c

static func pin(p: Control, c: Control, ax: float, ay: float, at: Vector2, size: Vector2) -> Control: # 以比例位置固定
	p.add_child(c); c.anchor_left = ax; c.anchor_right = ax; c.anchor_top = ay; c.anchor_bottom = ay; c.offset_left = at.x; c.offset_top = at.y; c.offset_right = at.x + size.x; c.offset_bottom = at.y + size.y; return c

static func row(gap: int, vertical := false) -> BoxContainer:
	var b: BoxContainer = VBoxContainer.new() if vertical else HBoxContainer.new(); b.add_theme_constant_override("separation", gap); b.mouse_filter = Control.MOUSE_FILTER_IGNORE; b.alignment = BoxContainer.ALIGNMENT_CENTER; return b

func wallet() -> PanelContainer:
	var p := PanelContainer.new(); var s := box(PAPER, 24, 3); s.content_margin_left = 9; s.content_margin_right = 16; p.add_theme_stylebox_override("panel", s); p.custom_minimum_size.y = 48; p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var r := row(5); r.add_child(icon("star", 30)); var l := text("0", 24, INK, heavy); r.add_child(l); p.add_child(r); wallets.append(l); return p

func card(sz: Vector2, c: Array, cut: float, on: bool) -> ColorRect:
	var r := ColorRect.new(); r.mouse_filter = Control.MOUSE_FILTER_IGNORE; var m := ShaderMaterial.new(); m.shader = card_shader
	for i in 4: m.set_shader_parameter("c%d" % (i + 1), c[i])
	m.set_shader_parameter("cut", cut); m.set_shader_parameter("ring", 1.0 if on else 0.0); r.material = m; r.custom_minimum_size = sz; r.resized.connect(func(): m.set_shader_parameter("size", r.size)); return r

class Drawing extends Control:
	var fn: Callable
	func _init(f: Callable) -> void: fn = f; mouse_filter = Control.MOUSE_FILTER_IGNORE
	func _draw() -> void: fn.call(self)

# ---- 建立畫面 ----
func _ready() -> void:
	add_child(lab)
	lines.mouse_filter = Control.MOUSE_FILTER_IGNORE; var lm := ShaderMaterial.new(); lm.shader = preload("res://shaders/screen.gdshader"); lines.material = lm; inside_layer(lines)
	veil.color = Color(INK, .45); inside_layer(veil); add_child(frame); frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for s in ["home", "hud", "paused", "result", "sheet"]: var c := Control.new(); c.mouse_filter = Control.MOUSE_FILTER_IGNORE; inside(frame, c); screens[s] = c; c.visible = false
	fade.color = SUN; fade.mouse_filter = Control.MOUSE_FILTER_IGNORE; var fm := ShaderMaterial.new(); fm.shader = preload("res://shaders/wipe.gdshader"); fm.set_shader_parameter("open", 1.0); fade.material = fm; inside_layer(fade)
	fit(); build_home(); build_hud(); build_paused(); build_result(); build_sheet()
	get_viewport().size_changed.connect(fit)

func inside_layer(c: Control) -> void: add_child(c); c.set_anchors_preset(Control.PRESET_FULL_RECT)

func fit() -> void:
	var v := get_viewport().get_visible_rect().size
	var w := minf(v.x, 560); frame.position = Vector2((v.x - w) / 2, 0); frame.size = Vector2(w, v.y)
	if OS.has_feature("mobile"): top = DisplayServer.get_display_safe_area().position.y * v.y / maxf(1, DisplayServer.window_get_size().y)
	fade.material.set_shader_parameter("size", v)

func build_home() -> void:
	var h: Control = screens.home
	pin(h, wallet(), 0, 0, Vector2(16, 14 + top), Vector2(0, 48))
	var m := btn(box(PAPER, 26, 3), Vector2(52, 52), "mute"); pin(h, m, 1, 0, Vector2(-68, 12 + top), Vector2(52, 52)); n.mute = m; n.mute_on = icon("sound", 28, INK); n.mute_off = icon("mute", 28, INK)
	for i in [n.mute_on, n.mute_off]: inside(m, i); fill(i, 12, 12, 12, 12)
	var t := Control.new(); t.mouse_filter = Control.MOUSE_FILTER_IGNORE; pin(h, t, .5, 0, Vector2(0, 74 + top), Vector2.ZERO); t.rotation_degrees = -3
	pin(t, text("怪獸", 70, Color.WHITE, heavy, 22, 5), 0, 0, Vector2(-200, 0), Vector2(400, 84)); pin(t, text("衝衝賽車", 86, SUN, heavy, 24, 6), 0, 0, Vector2(-220, 70), Vector2(440, 104))
	for d in [-1, 1]:
		var a := btn(box(PAPER, 24, 4), Vector2(64, 84), "cycle", d); pin(h, a, 0 if d < 0 else 1, .54, Vector2(16 if d < 0 else -80, -42), Vector2(64, 84)); var ic := icon("left" if d < 0 else "right", 36, INK); inside(a, ic); fill(ic, 14, 22, 14, 22)
	var dock := row(12, true); dock.alignment = BoxContainer.ALIGNMENT_END; h.add_child(dock); fill(dock, 16, 0, 16, 20)
	# 選手
	var who := btn(box(PAPER, 41, 4), Vector2(330, 82), "sheet", "team"); who.size_flags_horizontal = Control.SIZE_SHRINK_CENTER; dock.add_child(who)
	var r := row(12); r.alignment = BoxContainer.ALIGNMENT_BEGIN; inside(who, r); fill(r, 11, 0, 13, 0)
	var ty := PanelContainer.new(); ty.mouse_filter = Control.MOUSE_FILTER_IGNORE; ty.custom_minimum_size = Vector2(60, 60); ty.size_flags_vertical = Control.SIZE_SHRINK_CENTER; n.type = text("", 31, Color.WHITE, heavy); ty.add_child(n.type); r.add_child(ty); n.type_box = ty
	var nm := row(-4, true); nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL; n.name = text("", 28, INK, heavy); n.move = text("", 15, Color("665c80")); for l in [n.name, n.move]: l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT; nm.add_child(l)
	r.add_child(nm); var lv := row(0, true); n.level = []; for i in 3: var s := icon("star", 18); lv.add_child(s); n.level.push_front(s)
	r.add_child(lv); var u := PanelContainer.new(); u.mouse_filter = Control.MOUSE_FILTER_IGNORE; u.size_flags_vertical = Control.SIZE_SHRINK_CENTER; var us := box(BLUE, 22, 0); us.content_margin_left = 13; us.content_margin_right = 13; us.content_margin_top = 8; us.content_margin_bottom = 9; u.add_theme_stylebox_override("panel", us); u.add_child(text("選手", 18, Color.WHITE)); r.add_child(u)
	# 難度
	var md := PanelContainer.new(); md.size_flags_horizontal = Control.SIZE_SHRINK_CENTER; md.add_theme_stylebox_override("panel", box(INK, 26, 0, INK, 4)); dock.add_child(md); var mr := row(0); md.add_child(mr); n.modes = []
	for e in [true, false]: var b := btn(box(PAPER, 22, 0), Vector2(96, 44), "easy", e); var l := text("輕鬆" if e else "普通", 19); inside(b, l); mr.add_child(b); n.modes.append([b, l, e])
	# 出發
	var ac := row(10); dock.add_child(ac)
	for x in [["road", "賽道", "tracks", BLUE], null, ["paint", "換裝", "garage", Color("f0539b")]]:
		if x == null:
			var g := btn(box(RED, 26, 4), Vector2(100, 88), "go"); g.size_flags_horizontal = Control.SIZE_EXPAND_FILL; ac.add_child(g); n.go = g; var gr := row(6); inside(g, gr); n.go_star = icon("star", 34); gr.add_child(n.go_star); n.go_text = text("", 42, Color.WHITE, heavy); gr.add_child(n.go_text); continue
		var b := btn(box(PAPER, 26, 4), Vector2(80, 88), "sheet", x[2]); ac.add_child(b); var c := row(0, true); inside(b, c); c.add_child(icon(x[0], 34, x[3])); c.add_child(text(x[1], 18))

func build_hud() -> void:
	var h: Control = screens.hud
	var f := FontVariation.new(); f.base_font = heavy; f.variation_transform = Transform2D(Vector2(1, 0), Vector2(.18, 1), Vector2.ZERO)
	n.place = text("1", 92, Color.WHITE, f, 24, 3); n.place.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT; pin(h, n.place, 0, 0, Vector2(24, top - 2), Vector2(120, 112))
	var lp := PanelContainer.new(); lp.mouse_filter = Control.MOUSE_FILTER_IGNORE; var ls := box(INK, 16, 0); ls.content_margin_left = 14; ls.content_margin_right = 14; ls.content_margin_top = 2; ls.content_margin_bottom = 4; lp.add_theme_stylebox_override("panel", ls); n.lap = text("", 19, Color.WHITE); lp.add_child(n.lap); pin(h, lp, 0, 0, Vector2(16, 106 + top), Vector2.ZERO)
	var g := row(5); g.add_child(icon("star", 38)); n.got = text("0", 32, Color.WHITE, heavy, 13); g.add_child(n.got); pin(h, g, .5, 0, Vector2(-60, 14 + top), Vector2(120, 44))
	var p := btn(box(PAPER, 27, 3), Vector2(54, 54), "pause"); pin(h, p, 1, 0, Vector2(-68, 14 + top), Vector2(54, 54)); var ic := icon("pause", 26, INK); inside(p, ic); fill(ic, 14, 14, 14, 14); n.pause = p
	n.map = Drawing.new(draw_map); pin(h, n.map, 1, 0, Vector2(-106, 78 + top), Vector2(92, 92))
	n.big = text("", 150, Color.WHITE, heavy, 36, 6); pin(h, n.big, .5, .24, Vector2(-280, 0), Vector2(560, 190)); n.big.modulate.a = 0
	n.hint = {}
	for d in [-1, 1]: var a := Drawing.new(draw_hint.bind(d)); pin(h, a, 0 if d < 0 else 1, 1, Vector2(18 if d < 0 else -104, -122), Vector2(86, 86)); n.hint[d] = a
	n.power = Drawing.new(draw_power); pin(h, n.power, .5, 1, Vector2(-60, -142), Vector2(120, 120)); n.power.pivot_offset = Vector2(60, 60); n.ptype = text("", 44, Color.WHITE, heavy); inside(n.power, n.ptype)

var map_pts := PackedVector2Array()
var dots: Array = []
var steer := 0.0
var charge := 0.0
var power_color := RED
func set_map(t: Track) -> void:
	map_pts = outline(t.info, 78.0, Vector2(46, 46))
static func outline(info: Dictionary, size: float, mid: Vector2) -> PackedVector2Array:
	var a := Vector2.INF
	var b := -Vector2.INF
	var s: Array = info.S
	for i in range(0, s.size(), 28): var q := Vector2(s[i], s[i + 2]); a = a.min(q); b = b.max(q)
	var k := size / maxf(b.x - a.x, b.y - a.y); var o := PackedVector2Array()
	for i in range(0, s.size(), 28): o.append((Vector2(s[i], s[i + 2]) - (a + b) / 2) * k + mid)
	o.append(o[0]); o.append(o[1]); return o
func draw_map(c: Control) -> void:
	if map_pts.is_empty(): return
	c.draw_polyline(map_pts, INK, 10, true); c.draw_polyline(map_pts, PAPER, 5, true)
	for d in dots: var q := map_pts[int(d[0] * (map_pts.size() - 2)) % (map_pts.size() - 2)]; q = q.lerp(map_pts[int(d[0] * (map_pts.size() - 2)) + 1], fmod(d[0] * (map_pts.size() - 2), 1.0)); c.draw_circle(q, 8.0 if d[2] else 5.0, Color.WHITE if d[2] else INK, true, -1, true); c.draw_circle(q, 5.8 if d[2] else 3.6, d[1], true, -1, true)
func draw_hint(c: Control, d: int) -> void:
	var on := steer * d > 0; var m := Vector2(43, 43); c.draw_circle(m, 42, INK if on else Color(INK, .5), true, -1, true); c.draw_circle(m, 38, SUN if on else Color(PAPER, .75), true, -1, true)
	var k := -7.0 * d; c.draw_polyline([m + Vector2(k, -15), m - Vector2(k, 0), m + Vector2(k, 15)], INK if on else Color(INK, .7), 9, true)
func draw_power(c: Control) -> void:
	var m := Vector2(60, 60); c.draw_circle(m, 59, INK, true, -1, true); c.draw_circle(m, 40, power_color if charge >= 1 else Color("a59db8"), true, -1, true); c.draw_circle(m + Vector2(0, -17), 15, Color(1, 1, 1, .13), true, -1, true)
	if charge > .01: c.draw_arc(m, 50, -PI / 2, -PI / 2 + TAU * charge, 64, SUN, 9, true)

func pop(t: String, small: bool) -> void:
	var l: Label = n.big; l.text = t; l.label_settings.font_size = int(minf(74, 370.0 / maxi(1, t.length()))) if small else 160; l.label_settings.outline_size = 22 if small else 40; l.label_settings.font_color = SUN if small else Color.WHITE; l.pivot_offset = l.size / 2
	if n.has("tw") and n.tw: n.tw.kill()
	l.scale = Vector2.ONE * 1.9; l.modulate.a = 0; var w := l.create_tween(); n.tw = w; w.set_parallel(); w.tween_property(l, "scale", Vector2.ONE, .18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT); w.tween_property(l, "modulate:a", 1.0, .1); w.chain().tween_interval(.42); w.chain().tween_property(l, "modulate:a", 0.0, .18)

func wide(t: String, name: String, c := Color.WHITE, fc := INK) -> Button:
	var s := box(c, 22, 4); var b := btn(s, Vector2(0, 64), name); inside(b, text(t, 24, fc, heavy)); b.size_flags_horizontal = Control.SIZE_EXPAND_FILL; return b

func build_paused() -> void:
	var p := PanelContainer.new(); p.add_theme_stylebox_override("panel", box(PAPER, 34, 4, INK, 22)); pin(screens.paused, p, .5, .5, Vector2(-160, -160), Vector2(320, 320)); var c := row(12, true); p.add_child(c); c.add_child(text("休息一下", 31, INK, heavy)); c.add_child(wide("繼續", "resume", GREEN, Color.WHITE)); c.add_child(wide("重新開始", "start")); c.add_child(wide("回首頁", "home"))

func bottom_panel(s: Control) -> PanelContainer:
	var p := PanelContainer.new(); var b := box(PAPER, 34, 4); b.corner_radius_bottom_left = 0; b.corner_radius_bottom_right = 0; b.border_width_bottom = 0; b.content_margin_left = 16; b.content_margin_right = 16; b.content_margin_top = 18; b.content_margin_bottom = 20; p.add_theme_stylebox_override("panel", b); s.add_child(p); p.anchor_left = 0; p.anchor_right = 1; p.anchor_top = 1; p.anchor_bottom = 1; p.grow_vertical = Control.GROW_DIRECTION_BEGIN; return p

func build_result() -> void:
	var s: Control = screens.result; var m := row(8); pin(s, m, .5, 0, Vector2(-200, 26 + top), Vector2(400, 160)); m.add_child(text("第", 44, Color.WHITE, heavy, 18, 3)); n.rplace = text("1", 128, SUN, heavy, 30, 5); m.add_child(n.rplace); m.add_child(text("名", 44, Color.WHITE, heavy, 18, 3))
	var c := row(10, true); bottom_panel(s).add_child(c); n.board = GridContainer.new(); n.board.columns = 2; n.board.add_theme_constant_override("h_separation", 10); n.board.add_theme_constant_override("v_separation", 5); c.add_child(n.board)
	var pr := row(6); pr.add_child(icon("star", 40)); n.prize = text("", 34, INK, heavy); pr.add_child(n.prize); c.add_child(pr); n.news = text("", 18, Color("c02f4a")); n.news.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; c.add_child(n.news)
	var r := row(10); r.add_child(wide("回首頁", "home")); var a := wide("再比一次", "start", GREEN, Color.WHITE); a.size_flags_stretch_ratio = 1.4; r.add_child(a); c.add_child(r)

func build_sheet() -> void:
	var s: Control = screens.sheet; var p := bottom_panel(s); p.anchor_top = .1; n.sheet_panel = p; var c := row(12, true); p.add_child(c); var h := row(0); n.title = text("", 30, INK, heavy); h.add_child(n.title); var sp := Control.new(); sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL; h.add_child(sp); h.add_child(wallet()); c.add_child(h)
	var sc := ScrollContainer.new(); sc.size_flags_vertical = Control.SIZE_EXPAND_FILL; sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED; sc.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER; sc.scroll_deadzone = 12; c.add_child(sc); n.scroll = sc; n.body = row(10, true); n.body.size_flags_horizontal = Control.SIZE_EXPAND_FILL; n.body.alignment = BoxContainer.ALIGNMENT_BEGIN; sc.add_child(n.body); c.add_child(wide("好了", "close"))

# ---- 更新 ----
func show_only(a: Array) -> void:
	for s in screens: screens[s].visible = s in a
	veil.visible = "sheet" in a or "paused" in a
func is_open(s: String) -> bool: return screens[s].visible

func paint(shown: String) -> void:
	var g: Dictionary = Game.save; var m := Game.mon(shown); var own: bool = shown in g.mons
	for w in wallets: w.text = str(g.stars)
	n.type.text = m.type; n.type_box.add_theme_stylebox_override("panel", box(Color(m.color), 30, 0)); n.name.text = m.name; n.move.text = "絕招：" + m.move
	for i in 3: n.level[i].modulate = Color.WHITE if i < Game.level(shown) else Color(.45, .42, .5, .35)
	n.go_star.visible = not own; n.go_text.text = "出發" if own else "%d 解鎖" % m.price; n.go_text.label_settings.font_color = Color.WHITE if own else INK; n.go_text.label_settings.font_size = 42 if own else 27
	var c := RED if own else SUN if g.stars >= m.price else Color("d8d2e4"); for k in ["normal", "hover", "pressed"]: n.go.add_theme_stylebox_override(k, box(c, 26, 4))
	for x in n.modes: var on: bool = x[2] == g.easy; x[1].label_settings.font_color = INK if on else Color("cfc8e2"); for k in ["normal", "hover", "pressed"]: x[0].add_theme_stylebox_override(k, box(PAPER if on else INK, 22, 0))
	n.mute_on.visible = not g.mute; n.mute_off.visible = g.mute

func hud(r: Race, cars: Array) -> void:
	var k := r.player; var p := r.rank(k); n.place.text = str(p); n.place.label_settings.font_color = SUN if p == 1 else Color.WHITE; n.lap.text = "第 %d / %d 圈" % [clampi(k.lap + 1, 1, r.laps), r.laps]; n.got.text = str(k.stars); dots = []
	for i in range(cars.size() - 1, -1, -1): dots.append([r.track.wrap(r.karts[i].prog) / r.track.length, RED if i == 0 else Color(cars[i].m.color), i == 0])
	n.map.queue_redraw(); charge = 0.0 if k.place else k.charge; n.power.queue_redraw()

func result(place: int, win: int, news: String, order: Array, cars: Array) -> void:
	n.rplace.text = str(place); n.prize.text = "+%d" % win; n.news.text = news; n.news.visible = news != ""; for c in n.board.get_children(): c.queue_free()
	for i in order.size():
		var m: Dictionary = cars[order[i].i].m; var p := PanelContainer.new(); p.size_flags_horizontal = Control.SIZE_EXPAND_FILL; var s := box(Color("ffe491") if order[i].player else Color(1, 1, 1, 0), 14, 0, INK, 5); s.content_margin_left = 10; p.add_theme_stylebox_override("panel", s); var r := row(9); r.alignment = BoxContainer.ALIGNMENT_BEGIN; p.add_child(r); r.add_child(text(str(i + 1), 19, INK, heavy)); var d := Panel.new(); d.custom_minimum_size = Vector2(19, 19); d.size_flags_vertical = Control.SIZE_SHRINK_CENTER; d.add_theme_stylebox_override("panel", box(Color(m.color), 10, 3)); r.add_child(d); r.add_child(text(m.name, 19)); n.board.add_child(p)

func wipe(fn: Callable) -> void:
	if fade.get_meta("busy", false): return
	fade.set_meta("busy", true); fade.mouse_filter = Control.MOUSE_FILTER_STOP; var set_open := func(v): fade.material.set_shader_parameter("open", v); fade.visible = v < 1.0
	var w := create_tween(); fade.material.set_shader_parameter("open", 1.0); w.tween_method(func(v): fade.visible = true; fade.material.set_shader_parameter("open", v), 0.0, 1.0, .3)
	await w.finished; await get_tree().process_frame; fn.call()
	for i in 3: await get_tree().process_frame
	w = create_tween(); w.tween_method(func(v): fade.material.set_shader_parameter("open", v), 1.0, 0.0, .32); await w.finished
	fade.visible = false; fade.mouse_filter = Control.MOUSE_FILTER_IGNORE; fade.set_meta("busy", false)

# ---- 選單 ----
func cost(v: int, size := 15) -> PanelContainer:
	var p := PanelContainer.new(); p.mouse_filter = Control.MOUSE_FILTER_IGNORE; var s := box(PAPER, 16, 3); s.content_margin_left = 4; s.content_margin_right = 8; s.content_margin_top = 1; s.content_margin_bottom = 2; p.add_theme_stylebox_override("panel", s); var r := row(2); r.add_child(icon("star", size + 4)); r.add_child(text(str(v), size, INK, heavy)); p.add_child(r); return p

# 用同一套 3D 模型即時拍照
var studio: Environment
func photo(m: Dictionary, car = null) -> Texture2D:
	var g: Dictionary = Game.save; var key := "%s %d %s" % [m.id, Game.level(m.id), [car.id, g.paint, g.wheel] if car else ""]
	if not photos.has(key):
		var v := SubViewport.new(); v.size = Vector2i(300, 300); v.own_world_3d = true; v.transparent_bg = true; v.msaa_3d = Viewport.MSAA_4X; v.render_target_update_mode = SubViewport.UPDATE_ONCE; lab.add_child(v)
		var r := Racer.new(); v.add_child(r); r.setup(m, car if car else Game.data.cars[0], Game.by(Game.data.paints, g.paint) if car else null, g.wheel if car else "plain", 1 if car else Game.level(m.id)); r.rotation.y = -.75 if car else -.32; r.animate(.4, .2); r.body.visible = car == null
		var l := DirectionalLight3D.new(); v.add_child(l); l.look_at_from_position(Vector3(3, 6, 6), Vector3.ZERO); l.light_color = Color("fff1cf"); l.light_energy = 1.25
		if not studio: # 照片用的棚燈：拿草原天空當環境光與反射
			studio = Environment.new(); var p := PanoramaSkyMaterial.new(); p.panorama = World.real("sky_meadow"); studio.sky = Sky.new(); studio.sky.radiance_size = Sky.RADIANCE_SIZE_128; studio.sky.sky_material = p; studio.background_mode = Environment.BG_CLEAR_COLOR
			studio.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; studio.ambient_light_sky_contribution = 1.0; studio.ambient_light_energy = .7; studio.reflected_light_source = Environment.REFLECTION_SOURCE_SKY; studio.tonemap_mode = Environment.TONE_MAPPER_ACES; studio.tonemap_white = 6.0
		var we := WorldEnvironment.new(); we.environment = studio; v.add_child(we)
		var c := Camera3D.new(); v.add_child(c); c.fov = 26 if car else 24; c.look_at_from_position(Vector3(0, 4.2 if car else 2.7, 9.6), Vector3(0, .95 if car else 1.42, 0)); photos[key] = v
	return photos[key].get_texture()

func pic(t: Texture2D, dim: bool) -> TextureRect:
	var r := TextureRect.new(); r.texture = t; r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED; r.mouse_filter = Control.MOUSE_FILTER_IGNORE; r.modulate.a = .5 if dim else 1.0; return r

func tile(size: Vector2, c: Array, cut: float, on: bool, name: String, arg) -> Button:
	var b := btn(StyleBoxEmpty.new(), size, name, arg); b.size_flags_horizontal = Control.SIZE_EXPAND_FILL; inside(b, card(size, c, cut, on)); return b

func sheet(kind: String, shown: String) -> void:
	var g: Dictionary = Game.save; var keep: int = n.scroll.scroll_vertical if sheet_kind == kind else 0; sheet_kind = kind; n.title.text = {"tracks": "選賽道", "garage": "換裝", "team": "選選手"}[kind]; paint(shown)
	for c in n.body.get_children(): n.body.remove_child(c); c.queue_free()
	var grid := func(cols: int) -> GridContainer: var q := GridContainer.new(); q.columns = cols; q.add_theme_constant_override("h_separation", 4); q.add_theme_constant_override("v_separation", 4); q.size_flags_horizontal = Control.SIZE_EXPAND_FILL; q.mouse_filter = Control.MOUSE_FILTER_PASS; n.body.add_child(q); return q
	if kind == "team":
		var q: GridContainer = grid.call(3)
		for m in Game.data.monsters:
			var own: bool = m.id in g.mons; var c := Color(m.color).lerp(PAPER, .25); var b := tile(Vector2(110, 194), [c, PAPER.lerp(c, .25), PAPER.lerp(c, .25), PAPER], .7, shown == m.id, "mon", m.id); q.add_child(b); var p := pic(photo(m), not own); inside(b, p); fill(p, 8, 12, 8, 62)
			var bd := PanelContainer.new(); bd.mouse_filter = Control.MOUSE_FILTER_IGNORE; bd.add_theme_stylebox_override("panel", box(Color(m.dark), 17, 3)); bd.add_child(text(m.type, 16, Color.WHITE, heavy)); pin(b, bd, 0, 0, Vector2(12, 12), Vector2(34, 34)); pin(b, text(m.name, 19, INK, heavy), .5, 1, Vector2(-60, -60), Vector2(120, 26)); pin(b, text(m.move, 13, Color("4a4163")), .5, 1, Vector2(-60, -36), Vector2(120, 20)); if not own: pin(b, cost(m.price), 1, 0, Vector2(-66, 13), Vector2(54, 0))
	elif kind == "tracks":
		var q: GridContainer = grid.call(2)
		for t in Game.tracks:
			var ok: bool = t.id in g.tracks; var p: Dictionary = t.pal; var b := tile(Vector2(160, 178), [Color(p.skyTop), Color(p.skyLow), Color(p.ground), Color(p.ground2)], .48, g.track == t.id, "track", t.id); q.add_child(b)
			var d := Drawing.new(func(c: Control): var pts := outline(t, 104, Vector2(c.size.x / 2, 74)); c.draw_polyline(pts, INK, 15, true); c.draw_polyline(pts, Color.WHITE, 8, true)); d.modulate.a = 1.0 if ok else .3; inside(b, d)
			pin(b, text(t.name, 21, Color.WHITE, heavy, 9), .5, 1, Vector2(-90, -46), Vector2(180, 32)); if not ok: var lk := icon("lock", 44); pin(b, lk, .5, 0, Vector2(-22, 50), Vector2(44, 44))
			if g.best.has(t.id): pin(b, text("最佳第 %d 名" % g.best[t.id], 14, Color.WHITE, bold, 7), 1, 0, Vector2(-112, 11), Vector2(100, 22))
	else:
		var m := Game.mon(g.mon); var head := func(t: String) -> void: var l := text(t, 20, INK, heavy); l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT; n.body.add_child(l)
		head.call("車子"); var q: GridContainer = grid.call(3)
		for x in Game.data.cars: var own: bool = x.id in g.rides; var b := tile(Vector2(110, 132), [Color("dff0ff"), Color.WHITE, Color.WHITE, Color("f4ecdc")], .7, g.ride == x.id, "ride", x.id); q.add_child(b); var p := pic(photo(m, x), not own); inside(b, p); fill(p, 6, 8, 6, 28); pin(b, text(x.name, 16), .5, 1, Vector2(-60, -37), Vector2(120, 24)); if not own: pin(b, cost(x.price), 1, 0, Vector2(-62, 11), Vector2(50, 0))
		for part in [["車色", Game.data.paints, "paint", "paints"], ["輪胎", Game.data.wheels, "wheel", "wheels"]]:
			head.call(part[0]); q = grid.call(4); q.add_theme_constant_override("h_separation", 9); q.add_theme_constant_override("v_separation", 9)
			for x in part[1]:
				var on: bool = g[part[2]] == x.id; var b := btn(box(Color("fff1bf") if on else Color.WHITE, 20, 4 if on else 3, INK if on else Color("d9d1e6")), Vector2(80, 106), part[2], x.id); b.size_flags_horizontal = Control.SIZE_EXPAND_FILL; q.add_child(b); var c := row(2, true); inside(b, c); var ride := Game.by(Game.data.cars, g.ride)
				var d := Drawing.new(func(o: Control): var z := Vector2(o.size.x / 2, 23); o.draw_circle(z, 22, INK, true, -1, true); o.draw_circle(z, 19, (Color(x.color) if x.color else Color(ride.get("color", m.kart))) if part[2] == "paint" else Color(x.get("tread", x.tire)), true, -1, true); if part[2] == "wheel": o.draw_circle(z, 15, Color(x.tire), true, -1, true); o.draw_circle(z, 9, Color(x.hub), true, -1, true)); d.custom_minimum_size = Vector2(46, 46); c.add_child(d); c.add_child(text(x.name, 15))
				if not x.id in g[part[3]]: var w := row(1); w.add_child(icon("star", 17)); w.add_child(text(str(int(x.price)), 14, INK, heavy)); c.add_child(w)
	show_only(["home", "sheet"]); await get_tree().process_frame; n.scroll.scroll_vertical = keep
