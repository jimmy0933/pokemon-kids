# 把 build/mesh/*.bin 轉成引擎模型，並自動產生遠距離用的簡化版。
# godot --headless --path game -s ../tools/bake/mesh.gd -- [分組 總組數]
extends SceneTree

func _init() -> void:
	var src := ProjectSettings.globalize_path("res://") + "../build/mesh/"
	var arg := OS.get_cmdline_user_args()
	var part := int(arg[0]) if arg.size() > 1 else 0
	var of := int(arg[1]) if arg.size() > 1 else 1
	var names := DirAccess.get_files_at(src)
	var n := 0
	for i in names.size():
		if i % of != part: continue
		convert_file(src + names[i], "res://assets/mesh/" + names[i].replace(".bin", ".res"))
		n += 1
	print(n, " meshes")
	quit()

func convert_file(from: String, to: String) -> void:
	var b := FileAccess.get_file_as_bytes(from)
	var n := b.decode_u32(0)
	var m := b.decode_u32(4)
	var kind := b.decode_u32(8) # 0 造型、1 地形、2 植物、3 岩石
	var surface := kind == 1 # 地形與道路：不簡化，接縫才不會裂開
	var o := 12
	var pos := b.slice(o, o + n * 12).to_float32_array(); o += n * 12
	var nor := b.slice(o, o + n * 12).to_float32_array(); o += n * 12
	var col := b.slice(o, o + n * 4); o += n * 4
	var uv := b.slice(o, o + n * 16).to_float32_array(); o += n * 16
	var idx := b.slice(o, o + m * 4).to_int32_array()
	var a := []; a.resize(Mesh.ARRAY_MAX)
	var v := PackedVector3Array(); v.resize(n)
	var nn := PackedVector3Array(); nn.resize(n)
	var c := PackedColorArray(); c.resize(n)
	var u1 := PackedVector2Array(); u1.resize(n)
	var u2 := PackedVector2Array(); u2.resize(n)
	for i in n:
		v[i] = Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
		nn[i] = Vector3(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2])
		c[i] = Color8(col[i * 4], col[i * 4 + 1], col[i * 4 + 2], col[i * 4 + 3])
		u1[i] = Vector2(uv[i * 4], uv[i * 4 + 1])
		u2[i] = Vector2(uv[i * 4 + 2], uv[i * 4 + 3])
	a[Mesh.ARRAY_VERTEX] = v; a[Mesh.ARRAY_NORMAL] = nn; a[Mesh.ARRAY_COLOR] = c; a[Mesh.ARRAY_TEX_UV] = u1; a[Mesh.ARRAY_INDEX] = idx
	if surface:
		var t := PackedFloat32Array(); t.resize(n * 4) # 切線，給法線貼圖用
		for i in n:
			var tan := (Vector3.RIGHT - nn[i] * nn[i].x).normalized()
			t[i * 4] = tan.x; t[i * 4 + 1] = tan.y; t[i * 4 + 2] = tan.z; t[i * 4 + 3] = -1.0
		if not from.contains("_g"): t = road_tangents(v, nn, u1, idx)
		a[Mesh.ARRAY_TANGENT] = t
	elif kind == 3: a[Mesh.ARRAY_TANGENT] = road_tangents(v, nn, u1, idx)
	elif kind == 0: a[Mesh.ARRAY_TEX_UV2] = u2
	var im := ImporterMesh.new()
	im.add_surface(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, null, "", 0 if surface else Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
	if kind == 0 or kind == 3: im.generate_lods(60.0, 60.0, [])
	ResourceSaver.save(im.get_mesh(), to, ResourceSaver.FLAG_COMPRESS)

func road_tangents(v: PackedVector3Array, n: PackedVector3Array, uv: PackedVector2Array, idx: PackedInt32Array) -> PackedFloat32Array:
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in v.size(): st.set_uv(uv[i]); st.set_normal(n[i]); st.add_vertex(v[i])
	for i in idx: st.add_index(i)
	st.generate_tangents()
	return st.commit_to_arrays()[Mesh.ARRAY_TANGENT]
