shader_type canvas_item;
uniform float open = 1.0;
uniform vec2 size = vec2(400.0, 800.0);
void fragment() { float d = length((UV - 0.5) * size) / length(size * 0.5), r = (1.0 - open) * 1.05; COLOR.a = 1.0 - smoothstep(r - 0.01, r, d); }
