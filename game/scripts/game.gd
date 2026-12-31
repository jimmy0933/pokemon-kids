# 遊戲資料與存檔
extends Node
const PATH := "user://save.json"
const LEVELS := [0, 3, 8] # 跑 3 場、8 場各長大一次
var data: Dictionary
var tracks: Array = []
var save := {"stars": 0, "mons": ["dino", "ember", "bubble"], "mon": "dino", "rides": ["classic", "egg"], "ride": "egg", "tracks": ["meadow"], "track": "meadow", "paints": ["own"], "paint": "own", "wheels": ["plain", "dino"], "wheel": "dino", "easy": true, "mute": false, "best": {}, "runs": {}}

func _init() -> void:
	data = JSON.parse_string(FileAccess.get_file_as_string("res://assets/data.json"))
	for id in data.tracks: tracks.append(JSON.parse_string(FileAccess.get_file_as_string("res://assets/track_%s.json" % id)))
	restore()

func restore() -> void:
	var old = null
	if FileAccess.file_exists(PATH): old = JSON.parse_string(FileAccess.get_file_as_string(PATH))
	else: old = OldSave.read() # 第一次開原生版，把舊版進度搬過來
	if old is Dictionary: for k in old: if save.has(k) and typeof(old[k]) == typeof(save[k]) or k == "stars" and old[k] is float: save[k] = old[k]
	save.stars = int(save.stars)
	for l in [["mons", data.monsters, "mon"], ["rides", data.cars, "ride"], ["wheels", data.wheels, "wheel"], ["paints", data.paints, "paint"]]:
		for x in l[1]: if not x.price and not x.id in save[l[0]]: save[l[0]].append(x.id)
		if not save[l[2]] in save[l[0]]: save[l[2]] = l[1][0].id
	var top := 0 # 已開放的賽道之前全部開放；跑完過的下一條也開放
	for i in data.tracks.size(): if data.tracks[i] in save.tracks: top = maxi(top, i)
	for i in data.tracks.size(): if save.best.has(data.tracks[i]): top = maxi(top, i + 1)
	save.tracks = data.tracks.slice(0, top + 1)
	if not save.track in save.tracks: save.track = "meadow"
	store()

func store() -> void:
	var f := FileAccess.open(PATH, FileAccess.WRITE)
	if f: f.store_string(JSON.stringify(save))

func by(list: Array, id: String) -> Dictionary:
	for x in list: if x.id == id: return x
	return list[0]
func mon(id: String) -> Dictionary: return by(data.monsters, id)
func level(id: String) -> int: return LEVELS.filter(func(n): return save.runs.get(id, 0) >= n).size()
