# 音效、配樂、引擎聲與中文朗讀
class_name Sound extends Node
var pool: Array[AudioStreamPlayer] = []
var music := AudioStreamPlayer.new()
var loops := {} # 引擎低轉、高轉、加速、風、甩尾：音量隨車速變化
var rpm := 0.0
var gear := 0
var was_boost := false
var duck := 0.0
var turn := 0
var muted := false
var song := ""
var voice := ""

func _ready() -> void:
	var lim := AudioEffectHardLimiter.new(); lim.ceiling_db = -.5; AudioServer.add_bus_effect(0, lim) # 很多聲音疊在一起也不會破音
	for i in 14: var a := AudioStreamPlayer.new(); add_child(a); pool.append(a)
	add_child(music); music.volume_db = MUSIC
	for n in ["engine", "engine_high", "boost_loop", "wind_loop", "skid_loop"]:
		var e: AudioStreamWAV = load("res://assets/audio/%s.wav" % n).duplicate(); e.loop_mode = AudioStreamWAV.LOOP_FORWARD; e.loop_begin = 0; e.loop_end = 44100
		var a := AudioStreamPlayer.new(); a.stream = e; a.volume_db = -60; add_child(a); loops[n] = a

const MUSIC := -9.0

# 手機的語音引擎要一點時間才準備好，所以用到時才找；沒有中文語音就保持安靜
func find_voice() -> void:
	if not DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH): return
	for v in DisplayServer.tts_get_voices():
		var l: String = v.language.replace("-", "_").to_lower()
		if l.begins_with("zh_tw") or l.begins_with("zho_twn") or l.contains("hant"): voice = v.id; return
		if voice == "" and (l.begins_with("zh") or l.begins_with("cmn")): voice = v.id

# 每次音高差一點，聽起來才不會一直重複
func fx(n: String, db := 0.0, pitch := 1.0, file := "fx_") -> void:
	if muted: return
	var a := pool[turn]
	turn = (turn + 1) % pool.size(); a.stream = load("res://assets/audio/%s%s.wav" % [file, n]); a.volume_db = db; a.pitch_scale = pitch * randf_range(.97, 1.03); a.play()

func special(n: String) -> void: duck = 1.0; fx(n, 0.0, 1.0, "sp_")

func play(n: String) -> void:
	if song == n: return
	song = n; var s: AudioStreamOggVorbis = load("res://assets/audio/song_%s.ogg" % n); s.loop = true; music.stream = s; music.play()

func level(n: String, v: float, pitch: float, dt: float) -> void:
	var a: AudioStreamPlayer = loops[n]
	a.volume_db = lerpf(a.volume_db, linear_to_db(maxf(v, .001)), minf(1, dt * 12)); a.pitch_scale = clampf(pitch, .3, 4.0)
	if v > .002 and not a.playing: a.play()
	elif v <= .002 and a.volume_db < -50 and a.playing: a.stop()

# 引擎會換檔：同一檔內轉速往上爬，換檔時掉下來再爬
func engine(on: bool, v := 0.0, boost := false, skid := 0.0, dt := .016, wait := false) -> void:
	if not on:
		for a in loops.values(): a.stop(); a.volume_db = -60
		rpm = 0.0; gear = 0; was_boost = false; return
	var g := 0 if v < 9 else 1 if v < 18 else 2 if v < 27 else 3
	if g > gear and not boost: fx("bump", -18, 1.7) # 換檔「喀」一聲
	gear = g; var lo: float = [0.0, 7.0, 14.0, 20.0][g]; var hi: float = [10.0, 20.0, 29.0, 52.0][g]; var want := lerpf(.3, 1.0, clampf((v - lo) / (hi - lo), 0, 1))
	if wait: want = .18 + .4 * absf(sin(Time.get_ticks_msec() * .0042)) # 起跑前踩油門
	if boost: want = 1.15
	rpm = lerpf(rpm, want, minf(1, dt * 9)); var mix := clampf((rpm - .35) * 1.5, 0, 1)
	level("engine", .2 * (1 - mix * .75), .75 + rpm * .9, dt); level("engine_high", .17 * mix, .55 + rpm * .75, dt)
	level("boost_loop", .42 if boost else 0.0, .9 + clampf(v / 50.0, 0, 1) * .35, dt); level("wind_loop", clampf((v - 14) / 40, 0, .22), .7 + v * .014, dt); level("skid_loop", skid * .2, .95 + skid * .1, dt)
	if boost and not was_boost: fx("boost", 1.0); duck = maxf(duck, .8)
	elif was_boost and not boost: fx("boost_end", -5)
	was_boost = boost
	duck = maxf(0, duck - dt * .9); music.volume_db = MUSIC - duck * 7

func say(t: String) -> void:
	if muted: return
	if voice == "": find_voice()
	if voice == "": return
	DisplayServer.tts_stop(); DisplayServer.tts_speak(t, voice, 100, 1.15, .95)

func mute(m: bool) -> void:
	muted = m; AudioServer.set_bus_mute(0, m)
	if m and voice: DisplayServer.tts_stop()
