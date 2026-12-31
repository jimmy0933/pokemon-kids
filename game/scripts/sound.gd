# 音效、配樂、引擎聲與中文朗讀
class_name Sound extends Node
var pool: Array[AudioStreamPlayer] = []
var music := AudioStreamPlayer.new()
var motor := AudioStreamPlayer.new()
var turn := 0
var muted := false
var song := ""
var voice := ""

func _ready() -> void:
	for i in 10: var a := AudioStreamPlayer.new(); add_child(a); pool.append(a)
	add_child(music); music.volume_db = -5.0; add_child(motor)
	var e: AudioStreamWAV = load("res://assets/audio/engine.wav").duplicate(); e.loop_mode = AudioStreamWAV.LOOP_FORWARD; e.loop_begin = 0; e.loop_end = 44100; motor.stream = e; motor.volume_db = -60

# 手機的語音引擎要一點時間才準備好，所以用到時才找；沒有中文語音就保持安靜
func find_voice() -> void:
	if not DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH): return
	for v in DisplayServer.tts_get_voices():
		var l: String = v.language.replace("-", "_").to_lower()
		if l.begins_with("zh_tw") or l.begins_with("zho_twn") or l.contains("hant"): voice = v.id; return
		if voice == "" and (l.begins_with("zh") or l.begins_with("cmn")): voice = v.id

func fx(n: String) -> void:
	if muted: return
	var a := pool[turn]
	turn = (turn + 1) % pool.size(); a.stream = load("res://assets/audio/fx_%s.wav" % n); a.play()

func play(n: String) -> void:
	if song == n: return
	song = n; var s: AudioStreamOggVorbis = load("res://assets/audio/song_%s.ogg" % n); s.loop = true; music.stream = s; music.play()

func engine(on: bool, v := 0.0, boost := false) -> void:
	if on and not motor.playing: motor.play()
	motor.volume_db = move_toward(motor.volume_db, (-19.0 if boost else -22.0) if on else -60.0, 3.0); motor.pitch_scale = maxf(.1, (48 + v * 2.1) / 100)
	if not on: motor.stop(); motor.volume_db = -60

func say(t: String) -> void:
	if muted: return
	if voice == "": find_voice()
	if voice == "": return
	DisplayServer.tts_stop(); DisplayServer.tts_speak(t, voice, 100, 1.15, .95)

func mute(m: bool) -> void:
	muted = m; AudioServer.set_bus_mute(0, m)
	if m and voice: DisplayServer.tts_stop()
