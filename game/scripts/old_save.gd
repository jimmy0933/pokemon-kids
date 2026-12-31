# 讀取網頁版（v3.x）留在手機裡的進度。格式是 LevelDB：.log 是最新紀錄，.ldb 是壓縮過的表格。
class_name OldSave extends RefCounted
const KEY := "monster-racer-v1"

static func read(dir := "user://../app_webview/Default/Local Storage/leveldb/") -> Variant:
	var best = null
	var seq := -1
	for i in range(1, 400):
		for ext in ["ldb", "log"]:
			var f := "%s%06d.%s" % [dir, i, ext]
			if not FileAccess.file_exists(f): continue
			var b := FileAccess.get_file_as_bytes(f)
			for r in (table(b) if ext == "ldb" else journal(b)):
				if r[0] > seq: seq = r[0]; best = r[1]
	return JSON.parse_string(best) if best is String and best != "" else null

static func varint(b: PackedByteArray, at: Array) -> int:
	var v := 0
	var s := 0
	while at[0] < b.size() and s < 63:
		var c := b[at[0]]
		at[0] += 1; v |= (c & 127) << s; s += 7
		if c < 128: break
	return v

static func is_key(k: PackedByteArray) -> bool: return k.size() >= KEY.length() and k.slice(k.size() - KEY.length()).get_string_from_ascii() == KEY

static func text(v: PackedByteArray) -> String:
	if v.is_empty(): return ""
	return v.slice(1).get_string_from_utf16() if v[0] == 0 else v.slice(1).get_string_from_ascii()

static func journal(b: PackedByteArray) -> Array:
	var out := []
	var rec := PackedByteArray()
	var o := 0
	while o + 7 <= b.size():
		if 32768 - o % 32768 < 7: o += 32768 - o % 32768; continue
		var n := b.decode_u16(o + 4)
		var kind := b[o + 6]
		if kind == 0 or kind > 4 or o + 7 + n > b.size(): break
		if kind == 1 or kind == 2: rec = PackedByteArray()
		rec.append_array(b.slice(o + 7, o + 7 + n)); o += 7 + n
		if kind == 1 or kind == 4: batch(rec, out)
	return out

static func batch(r: PackedByteArray, out: Array) -> void:
	if r.size() < 12: return
	var seq := r.decode_s64(0)
	var at := [12]
	for i in r.decode_u32(8):
		if at[0] >= r.size(): return
		var put := r[at[0]] == 1
		at[0] += 1
		var n := varint(r, at)
		var k := r.slice(at[0], at[0] + n); at[0] += n
		var v := PackedByteArray()
		if put: n = varint(r, at); v = r.slice(at[0], at[0] + n); at[0] += n
		if is_key(k): out.append([seq + i, text(v)])

static func block(b: PackedByteArray, o: int, n: int) -> PackedByteArray:
	if o < 0 or o + n >= b.size(): return PackedByteArray()
	var d := b.slice(o, o + n)
	return unsnap(d) if b[o + n] == 1 else d

static func entries(d: PackedByteArray) -> Array:
	var out := []
	if d.size() < 4: return out
	var end := d.size() - 4 - d.decode_u32(d.size() - 4) * 4
	var at := [0]
	var key := PackedByteArray()
	while at[0] < end:
		var share := varint(d, at)
		var more := varint(d, at)
		var n := varint(d, at)
		key = key.slice(0, share); key.append_array(d.slice(at[0], at[0] + more)); at[0] += more
		out.append([key, d.slice(at[0], at[0] + n)]); at[0] += n
	return out

static func table(b: PackedByteArray) -> Array:
	var out := []
	if b.size() < 48: return out
	var at := [b.size() - 48]
	varint(b, at); varint(b, at)
	var io := varint(b, at)
	var index := block(b, io, varint(b, at))
	for e in entries(index):
		var h := [0]
		var o := varint(e[1], h)
		for r in entries(block(b, o, varint(e[1], h))):
			var k: PackedByteArray = r[0]
			if k.size() > 8 and is_key(k.slice(0, k.size() - 8)): var tag := k.decode_s64(k.size() - 8); out.append([tag >> 8, text(r[1]) if tag & 255 else ""])
	return out

static func unsnap(d: PackedByteArray) -> PackedByteArray:
	var at := [0]
	varint(d, at)
	var i: int = at[0]
	var o := PackedByteArray()
	while i < d.size():
		var c := d[i]
		var n := 0
		var back := 0
		i += 1
		if c & 3 == 0:
			n = (c >> 2) + 1
			if n > 60: # 長度另外寫在後面 1～4 個位元組
				var x := n - 60
				n = 1
				for j in x: n += d[i + j] << (8 * j)
				i += x
			o.append_array(d.slice(i, i + n)); i += n; continue
		if c & 3 == 1: n = ((c >> 2) & 7) + 4; back = ((c >> 5) << 8) | d[i]; i += 1
		elif c & 3 == 2: n = (c >> 2) + 1; back = d.decode_u16(i); i += 2
		else: n = (c >> 2) + 1; back = d.decode_u32(i); i += 4
		if back <= 0 or back > o.size(): return PackedByteArray()
		for j in n: o.append(o[o.size() - back])
	return o
